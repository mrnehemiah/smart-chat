import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { AccessToken } from "npm:livekit-server-sdk@2.20.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://mrnehemiah.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  const origin = req.headers.get("origin");
  if (origin && origin !== "https://mrnehemiah.github.io") {
    return json(403, { error: "Origin not allowed" });
  }

  const authorization = req.headers.get("Authorization");
  const bearer = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!bearer) return json(401, { error: "Sign in is required" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const livekitUrl = Deno.env.get("LIVEKIT_URL");
  const livekitApiKey = Deno.env.get("LIVEKIT_API_KEY");
  const livekitApiSecret = Deno.env.get("LIVEKIT_API_SECRET");
  if (!supabaseUrl || !supabaseAnonKey) {
    return json(503, { error: "Authentication service is not configured" });
  }
  if (!livekitUrl || !livekitApiKey || !livekitApiSecret) {
    return json(503, { error: "Calling service is not configured yet" });
  }

  let payload: { sessionId?: unknown };
  try {
    payload = await req.json();
  } catch {
    return json(400, { error: "Invalid JSON body" });
  }
  const sessionId = typeof payload.sessionId === "string" ? payload.sessionId : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId)) {
    return json(400, { error: "A valid sessionId is required" });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: "Bearer " + bearer } },
  });

  const { data: userData, error: authError } = await supabase.auth.getUser(bearer);
  if (authError || !userData.user) return json(401, { error: "Session is invalid or expired" });

  const { data: callSession, error: sessionError } = await supabase
    .from("call_sessions")
    .select("id, conversation_id, room_name, status")
    .eq("id", sessionId)
    .maybeSingle();

  if (sessionError) {
    console.error("Calling session lookup failed", sessionError.message);
    return json(403, { error: "Unable to verify call access" });
  }
  if (!callSession || !["ringing", "active"].includes(callSession.status)) {
    return json(404, { error: "Call session is unavailable" });
  }

  // Re-check current conversation membership on every token request.
  // A previously accepted invitation must not outlive removal from the chat.
  const { data: membership, error: membershipError } = await supabase
    .from("conversation_members")
    .select("user_id")
    .eq("conversation_id", callSession.conversation_id)
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (membershipError) {
    console.error("Calling membership lookup failed", membershipError.message);
    return json(403, { error: "Unable to verify current conversation membership" });
  }
  if (!membership) {
    return json(403, { error: "You are no longer a member of this conversation" });
  }

  const { data: participant, error: participantError } = await supabase
    .from("call_participants")
    .select("status")
    .eq("session_id", sessionId)
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (participantError) {
    console.error("Calling participant lookup failed", participantError.message);
    return json(403, { error: "Unable to verify call invitation" });
  }
  if (!participant || participant.status !== "accepted") {
    return json(403, { error: "Accept the call invitation before joining" });
  }

  // Never admit a participant into a room while an active recording lacks their explicit consent.
  // The participant must wait until the current recording is stopped, then consent to a new request.
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (serviceRoleKey) {
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: activeRecording, error: recordingLookupError } = await admin
      .from("call_recordings")
      .select("id,status")
      .eq("session_id", sessionId)
      .in("status", ["starting", "recording", "stop_requested", "stopping"])
      .maybeSingle();
    if (recordingLookupError) {
      console.error("Call recording join guard failed", recordingLookupError.message);
      return json(503, { error: "Unable to verify recording consent before joining" });
    }
    if (activeRecording) {
      const { data: consent } = await admin.from("call_recording_consents")
        .select("decision")
        .eq("recording_id", activeRecording.id)
        .eq("user_id", userData.user.id)
        .maybeSingle();
      if (consent?.decision !== "accepted") {
        await admin.from("call_recording_audit").insert({ recording_id: activeRecording.id, actor_id: userData.user.id, event: "late_join_blocked", details: { reason: "missing_explicit_consent" } });
        return json(409, { error: "Simu inarekodiwa. Mwombe mshiriki asimamishe kurekodi kabla ya kujiunga; ridhaa mpya itahitajika kabla ya kurekodi tena." });
      }
    }
  }

  const token = new AccessToken(livekitApiKey, livekitApiSecret, {
    identity: userData.user.id,
    ttl: "10m",
  });
  token.addGrant({
    roomJoin: true,
    room: callSession.room_name,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  try {
    const jwt = await token.toJwt();
    return json(200, {
      serverUrl: livekitUrl,
      token: jwt,
      roomName: callSession.room_name,
      expiresIn: 600,
    });
  } catch (error) {
    console.error("LiveKit token signing failed", error);
    return json(500, { error: "Could not create a calling session" });
  }
});
