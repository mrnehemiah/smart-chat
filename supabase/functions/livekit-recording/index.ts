import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { AccessToken } from "npm:livekit-server-sdk@2.20.2";

const allowedOrigin = "https://mrnehemiah.github.io";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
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
function requiredEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing server configuration: ${name}`);
  return value;
}
function egressBaseUrl(value: string) {
  return value.replace(/^wss:/i, "https:").replace(/^ws:/i, "http:").replace(/\/$/, "");
}
async function egressRequest(method: "StartEgress" | "StopEgress", payload: Record<string, unknown>) {
  const host = egressBaseUrl(requiredEnv("LIVEKIT_URL"));
  const token = new AccessToken(requiredEnv("LIVEKIT_API_KEY"), requiredEnv("LIVEKIT_API_SECRET"), { ttl: "5m" });
  token.addGrant({ roomRecord: true });
  const jwt = await token.toJwt();
  const response = await fetch(`${host}/twirp/livekit.Egress/${method}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${jwt}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error("LiveKit Egress request failed", method, response.status, body?.msg || body?.message || "unknown");
    throw new Error("LiveKit recording service rejected the request");
  }
  return body as Record<string, unknown>;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });
  const origin = req.headers.get("origin");
  if (origin && origin !== allowedOrigin) return json(403, { error: "Origin not allowed" });

  const bearer = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!bearer) return json(401, { error: "Sign in is required" });

  const supabaseUrl = requiredEnv("SUPABASE_URL");
  const anonKey = requiredEnv("SUPABASE_ANON_KEY");
  const serviceKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${bearer}` } },
  });
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser(bearer);
  if (authError || !authData.user) return json(401, { error: "Session is invalid or expired" });
  const userId = authData.user.id;

  let input: { action?: unknown; sessionId?: unknown; recordingId?: unknown; decision?: unknown; reason?: unknown };
  try { input = await req.json(); } catch { return json(400, { error: "Invalid JSON body" }); }
  const action = input.action;
  const sessionId = typeof input.sessionId === "string" ? input.sessionId : "";
  const recordingId = typeof input.recordingId === "string" ? input.recordingId : "";
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (action === "request") {
    if (!uuid.test(sessionId)) return json(400, { error: "A valid sessionId is required" });
    const { data, error } = await userClient.rpc("request_call_recording", { p_session_id: sessionId });
    if (error) return json(403, { error: error.message });
    return json(200, { recordingId: data, status: "collecting_consent" });
  }
  if (action === "purge-expired") {
    const role = authData.user.app_metadata?.role;
    if (role !== "admin" && role !== "super_admin") return json(403, { error: "Administrator access required" });
    const { data: expired, error: expiredError } = await admin.from("call_recordings")
      .select("id,object_path,storage_bucket")
      .lt("retention_until", new Date().toISOString())
      .is("deleted_at", null)
      .in("status", ["stopped", "failed", "declined"]);
    if (expiredError) return json(500, { error: "Unable to list expired recordings" });
    let deleted = 0;
    for (const item of expired || []) {
      if (item.object_path) {
        const { error: storageError } = await admin.storage.from(item.storage_bucket).remove([item.object_path]);
        if (storageError) { console.error("Expired recording delete failed", item.id, storageError.message); continue; }
      }
      const { error: updateError } = await admin.from("call_recordings")
        .update({ object_path: null, deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", item.id);
      if (updateError) { console.error("Expired recording metadata update failed", item.id, updateError.message); continue; }
      await admin.from("call_recording_audit").insert({ recording_id: item.id, actor_id: userId, event: "recording_deleted", details: { reason: "retention_expired" } });
      deleted++;
    }
    return json(200, { deleted });
  }
  if (!uuid.test(recordingId)) return json(400, { error: "A valid recordingId is required" });

  const { data: recording, error: recordingError } = await admin.from("call_recordings")
    .select("id,session_id,status,egress_id,storage_bucket,object_path")
    .eq("id", recordingId).maybeSingle();
  if (recordingError || !recording) return json(404, { error: "Recording request not found" });
  const { data: participant } = await admin.from("call_participants")
    .select("user_id,status").eq("session_id", recording.session_id).eq("user_id", userId).maybeSingle();
  if (!participant) return json(403, { error: "Only call participants can control recording" });
  // Departed participants retain only the safety-stop permission. Consent,
  // withdrawal, and start actions require a currently accepted participant.
  if (action !== "stop" && participant.status !== "accepted") {
    return json(403, { error: "Only active call participants can change recording consent or state" });
  }

  if (action === "respond") {
    if (input.decision !== "accepted" && input.decision !== "declined") return json(400, { error: "Invalid consent decision" });
    const { data: status, error } = await userClient.rpc("respond_to_call_recording", {
      p_recording_id: recordingId, p_decision: input.decision,
    });
    if (error) return json(409, { error: error.message });
    if (status !== "approved") return json(200, { status });
    // Continue below and atomically claim the single start attempt.
  } else if (action === "withdraw") {
    const { data: withdrawStatus, error } = await userClient.rpc("withdraw_call_recording_consent", { p_recording_id: recordingId });
    if (error) return json(409, { error: error.message });
    if (withdrawStatus !== "stop_requested") return json(200, { status: withdrawStatus || "declined" });
    return await stopRecording(admin, recording, "consent_withdrawn");
  } else if (action === "stop") {
    const allowedReasons = ["participant_stopped", "participant_left", "late_join", "call_ended"];
    const reason = typeof input.reason === "string" && allowedReasons.includes(input.reason) ? input.reason : "participant_stopped";
    return await stopRecording(admin, recording, reason);
  } else if (action !== "start" && action !== "respond") {
    return json(400, { error: "Unsupported action" });
  }

  const { data: claimed, error: claimError } = await admin.rpc("claim_call_recording_start", { p_recording_id: recordingId });
  if (claimError) return json(500, { error: "Unable to authorize recording start" });
  if (!claimed) {
    const { data: current } = await admin.from("call_recordings").select("status,egress_id").eq("id", recordingId).maybeSingle();
    return json(200, { status: current?.status || "unchanged", egressId: current?.egress_id || null });
  }
  const { data: session, error: sessionError } = await admin.from("call_sessions")
    .select("room_name,status,call_type").eq("id", recording.session_id).maybeSingle();
  if (sessionError || !session || session.status !== "active") {
    await admin.rpc("mark_call_recording_stopped", { p_recording_id: recordingId, p_failed: true, p_reason: "call_not_active" });
    return json(409, { error: "Call is no longer active" });
  }

  const bucket = requiredEnv("RECORDING_S3_BUCKET");
  const objectPath = `${recording.session_id}/${recordingId}.mp4`;
  try {
    const egress = await egressRequest("StartEgress", {
      room_name: session.room_name,
      template: session.call_type === "voice" ? { audio_only: true } : { layout: "grid" },
      outputs: [{ file: { file_type: "MP4", filepath: objectPath } }],
      storage: { s3: {
        access_key: requiredEnv("RECORDING_S3_ACCESS_KEY"),
        secret: requiredEnv("RECORDING_S3_SECRET"),
        bucket,
        region: requiredEnv("RECORDING_S3_REGION"),
        endpoint: requiredEnv("RECORDING_S3_ENDPOINT"),
        force_path_style: true,
      } },
    });
    const egressId = typeof egress.egress_id === "string" ? egress.egress_id : "";
    if (!egressId) throw new Error("LiveKit did not return an Egress ID");
    const { error: markError } = await admin.rpc("mark_call_recording_started", {
      p_recording_id: recordingId, p_egress_id: egressId, p_object_path: objectPath,
    });
    if (markError) {
      console.error("Recording start commit was rejected; stopping Egress", markError.message);
      try {
        await egressRequest("StopEgress", { egress_id: egressId });
      } catch (stopError) {
        console.error("Rollback stop after rejected start failed", stopError);
        await admin.rpc("mark_call_recording_stopped", { p_recording_id: recordingId, p_failed: true, p_reason: "state_commit_failed" });
        return json(503, { error: "Recording stop could not be confirmed. Contact support immediately." });
      }
      const { error: finalizeError } = await admin.rpc("mark_call_recording_stopped", {
        p_recording_id: recordingId, p_failed: false, p_reason: "stop_during_start",
      });
      if (finalizeError) return json(503, { error: "Recording was stopped but its final state needs reconciliation" });
      return json(200, { status: "stopped", reason: "stop_during_start" });
    }
    return json(200, { status: "recording", recordingId, egressId });
  } catch (error) {
    console.error("Call recording start failed", error);
    await admin.rpc("mark_call_recording_stopped", { p_recording_id: recordingId, p_failed: true, p_reason: "egress_start_failed" });
    return json(503, { error: "Recording could not start. No recording is active." });
  }
});

async function stopRecording(admin: any, recording: {
  id: string; egress_id: string | null; status: string;
}, reason: string) {
  const { data: claim, error } = await admin.rpc("claim_call_recording_stop", {
    p_recording_id: recording.id, p_reason: reason,
  });
  if (error || !claim || typeof claim !== "object") {
    return json(500, { error: "Unable to authorize recording stop" });
  }

  // A concurrent stop must never be treated as a completed stop. Likewise,
  // a start in flight has no Egress ID yet; its start handler performs rollback
  // after it receives the rejected start-state commit.
  if (claim.claimed !== true) {
    const status = typeof claim.status === "string" ? claim.status : "unknown";
    if (status === "stopping" || status === "starting" || status === "stop_requested") {
      return json(202, { status: "stop_in_progress" });
    }
    return json(200, { status });
  }
  const egressId = typeof claim.egress_id === "string" ? claim.egress_id : "";
  if (!egressId) return json(202, { status: "stop_in_progress" });

  try {
    await egressRequest("StopEgress", { egress_id: egressId });
    const { error: finalizeError } = await admin.rpc("mark_call_recording_stopped", {
      p_recording_id: recording.id, p_failed: false, p_reason: reason,
    });
    if (finalizeError) {
      console.error("Egress stopped but database finalization failed", finalizeError.message);
      return json(503, { error: "Recording stopped; status reconciliation is required" });
    }
    return json(200, { status: "stopped" });
  } catch (error) {
    console.error("Call recording stop failed", error);
    await admin.rpc("mark_call_recording_stopped", { p_recording_id: recording.id, p_failed: true, p_reason: "egress_stop_failed" });
    return json(503, { error: "Recording stop could not be confirmed. Contact support immediately." });
  }
}
