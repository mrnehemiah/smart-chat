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

  const bearer = req.headers.get("Authorization")?.match(/^Bearer\\s+(.+)$/i)?.[1];
  if (!bearer) return json(401, { error: "Sign in is required" });

  let payload: { phoneNumbers?: unknown };
  try {
    payload = await req.json();
  } catch {
    return json(400, { error: "Invalid JSON body" });
  }

  if (!Array.isArray(payload.phoneNumbers) || payload.phoneNumbers.length < 1 || payload.phoneNumbers.length > 100) {
    return json(400, { error: "Choose between 1 and 100 contacts" });
  }
  const phoneNumbers = [...new Set(payload.phoneNumbers)];
  if (phoneNumbers.some((phone) => typeof phone !== "string" || !/^\\+[1-9]\\d{7,14}$/.test(phone))) {
    return json(400, { error: "Phone numbers must use international format" });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return json(503, { error: "Contact discovery is not configured" });
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(bearer);
  if (authError || !authData.user) return json(401, { error: "Session is invalid or expired" });

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: matches, error } = await admin.rpc("match_smartchat_contacts", {
    p_user_id: authData.user.id,
    p_phone_numbers: phoneNumbers,
  });

  if (error) {
    console.error("Contact lookup failed", error.message);
    const limited = /limit reached/i.test(error.message);
    return json(limited ? 429 : 400, { error: limited ? "Contact lookup limit reached. Try again later." : "Unable to match contacts right now." });
  }

  return json(200, { matches: matches || [] });
});
