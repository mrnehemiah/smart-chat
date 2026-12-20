import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
});
const anon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
});
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
const hash = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
};
const randomCode = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return [...bytes].map(byte => String(byte % 10)).join("");
};
async function signedInUser(request: Request) {
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || token === SUPABASE_ANON_KEY) throw new Error("Sign in on your primary phone to approve this device.");
  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new Error("Your Smart Chat session is no longer valid. Sign in again.");
  return { user: data.user, token };
}
Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await request.json();
    const action = String(body.action || "");
    if (action === "start") {
      await admin.rpc("cleanup_linked_device_pairings");
      const code = randomCode();
      const pairId = crypto.randomUUID();
      const device = {
        device_name: String(body.device_name || "Desktop").slice(0, 100),
        device_type: ["Desktop", "Web browser", "Tablet"].includes(body.device_type) ? body.device_type : "Desktop",
        browser: String(body.browser || "").slice(0, 80),
        platform: String(body.platform || "").slice(0, 80),
        device_fingerprint_hash: String(body.device_fingerprint_hash || "")
      };
      if (!/^[a-f0-9]{64,128}$/i.test(device.device_fingerprint_hash)) throw new Error("Invalid device identity.");
      const { error } = await admin.from("linked_device_pairings").insert({
        id: pairId, code_hash: await hash(code), ...device,
        status: "pending", expires_at: new Date(Date.now() + 60000).toISOString()
      });
      if (error) throw error;
      return json({ pair_id: pairId, code, expires_in: 60 });
    }

    if (action === "poll") {
      const codeHash = await hash(String(body.code || ""));
      const { data, error } = await admin.from("linked_device_pairings")
        .select("status,expires_at").eq("id", body.pair_id).eq("code_hash", codeHash).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Linking request not found.");
      if (new Date(data.expires_at).getTime() <= Date.now() && data.status === "pending") {
        await admin.from("linked_device_pairings").update({ status: "expired" }).eq("id", body.pair_id);
        return json({ status: "expired" });
      }
      return json({ status: data.status });
    }

    if (action === "approve") {
      const { user } = await signedInUser(request);
      if (!user.email) throw new Error("This account needs a verified email address to link a device.");
      const code = String(body.code || "").replace(/\D/g, "");
      if (code.length !== 12) throw new Error("Enter the 12-digit linking code.");
      const codeHash = await hash(code);
      const { data: pairing, error: pairingError } = await admin.from("linked_device_pairings")
        .select("id,device_name,status,expires_at").eq("code_hash", codeHash).maybeSingle();
      if (pairingError) throw pairingError;
      if (!pairing || pairing.status !== "pending" || new Date(pairing.expires_at).getTime() <= Date.now()) {
        throw new Error("Linking code is invalid or has expired.");
      }
      const { data: link, error: linkError } = await admin.auth.admin.generateLink({
        type: "magiclink",
        email: user.email
      });
      if (linkError) throw linkError;
      const tokenHash = link.properties?.hashed_token;
      if (!tokenHash) throw new Error("Could not create a secure one-time device session.");
      const { data: deviceId, error: approveError } = await admin.rpc("approve_linked_device_pairing", {
        p_pair_id: pairing.id,
        p_code_hash: codeHash,
        p_user_id: user.id,
        p_token_hash: tokenHash
      });
      if (approveError) throw approveError;
      return json({ approved: true, device_id: deviceId, device_name: pairing.device_name });
    }

    if (action === "complete") {
      const codeHash = await hash(String(body.code || ""));
      const { data, error } = await admin.rpc("consume_linked_device_pairing", {
        p_pair_id: body.pair_id,
        p_code_hash: codeHash
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row?.token_hash) throw new Error("This linking approval has expired or has already been used.");
      const { data: verified, error: verifyError } = await anon.auth.verifyOtp({
        token_hash: row.token_hash,
        type: "email"
      });
      if (verifyError || !verified.session) throw verifyError || new Error("Could not establish the linked device session.");
      return json({
        access_token: verified.session.access_token,
        refresh_token: verified.session.refresh_token,
        expires_at: verified.session.expires_at,
        device_id: row.device_id
      });
    }

    if (action === "touch") {
      const { user } = await signedInUser(request);
      const deviceId = String(body.device_id || "");
      if (!deviceId) throw new Error("Missing linked device identity.");
      const { data: device, error: deviceError } = await admin.from("user_devices")
        .select("id,revoked_at").eq("id", deviceId).eq("user_id", user.id).maybeSingle();
      if (deviceError) throw deviceError;
      if (!device || device.revoked_at) return json({ revoked: true });
      const { error: touchError } = await admin.from("user_devices")
        .update({ last_seen_at: new Date().toISOString() })
        .eq("id", deviceId).eq("user_id", user.id).is("revoked_at", null);
      if (touchError) throw touchError;
      return json({ revoked: false });
    }

    if (action === "list" || action === "revoke" || action === "revoke_all") {
      const { user } = await signedInUser(request);
      if (action === "list") {
        await admin.rpc("cleanup_linked_device_pairings");
        const { data, error } = await admin.from("user_devices")
          .select("id,device_name,device_type,browser,platform,last_seen_at,created_at,revoked_at")
          .eq("user_id", user.id).order("last_seen_at", { ascending: false }).limit(20);
        if (error) throw error;
        return json({ devices: data || [] });
      }
      const update = { revoked_at: new Date().toISOString() };
      let query = admin.from("user_devices").update(update).eq("user_id", user.id).is("revoked_at", null);
      if (action === "revoke") query = query.eq("id", body.device_id);
      const { data, error } = await query.select("id");
      if (error) throw error;
      return json({ revoked: data?.length || 0 });
    }

    throw new Error("Unsupported linked-device action.");
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unexpected linked-device error." }, 400);
  }
});
