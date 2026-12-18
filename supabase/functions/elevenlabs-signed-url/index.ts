import { createClient } from "npm:@supabase/supabase-js@2.57.4";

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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  const origin = req.headers.get("origin");
  if (origin && origin !== allowedOrigin) return json(403, { error: "Origin not allowed" });

  const bearer = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!bearer) return json(401, { error: "Sign in is required" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const apiKey = Deno.env.get("ELEVENLABS_API_KEY");
  const agentId = Deno.env.get("ELEVENLABS_AGENT_ID");
  if (!supabaseUrl || !anonKey) return json(503, { error: "Authentication service is not configured" });
  if (!apiKey || !agentId) return json(503, { error: "AI voice service is not configured yet" });

  const supabase = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${bearer}` } },
  });
  const { data, error } = await supabase.auth.getUser(bearer);
  if (error || !data.user) return json(401, { error: "Session is invalid or expired" });

  try {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`,
      { method: "GET", headers: { "xi-api-key": apiKey } },
    );
    if (!response.ok) {
      console.error("ElevenLabs signed URL request failed", response.status);
      return json(response.status === 401 || response.status === 403 ? 503 : 502, {
        error: "Could not start the AI voice session",
      });
    }
    const payload = await response.json();
    if (typeof payload.signed_url !== "string" || !payload.signed_url.startsWith("wss://")) {
      return json(502, { error: "AI voice service returned an invalid session URL" });
    }
    return json(200, { signedUrl: payload.signed_url });
  } catch (error) {
    console.error("ElevenLabs connection error", error);
    return json(502, { error: "AI voice service is temporarily unavailable" });
  }
});
