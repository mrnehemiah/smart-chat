import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const url = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const anon = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
const allowedOrigins = new Set(["https://mrnehemiah.github.io", "http://localhost:5500", "http://127.0.0.1:5500"]);
function responseHeaders(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const headers = new Headers({ "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json", "Cache-Control": "no-store", "Vary": "Origin" });
  if (allowedOrigins.has(origin)) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}
const json = (req: Request, body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: responseHeaders(req) });
const hash = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
};
const randomCode = () => {
  let code = "";
  while (code.length < 6) {
    for (const byte of crypto.getRandomValues(new Uint8Array(32))) {
      if (byte >= 250) continue;
      code += String(byte % 10);
      if (code.length === 6) break;
    }
  }
  return code;
};
const isHash = (value: unknown) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
async function signedInUser(req: Request) {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || token === anonKey) return null;
  const { data, error } = await anon.auth.getUser(token);
  return error ? null : data.user;
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: responseHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);
  try {
    const body = await req.json();
    const action = String(body.action || "");
    const user = await signedInUser(req);

    if (action === "start") {
      if (!isHash(body.device_fingerprint_hash) || !isHash(body.pairing_secret_hash)) return json(req, { error: "Invalid device pairing proof." }, 400);
      const { data: startAllowed, error: startLimitError } = await admin.rpc("consume_linked_device_pairing_rate_limit", {
        p_bucket_key: await hash("start:" + body.device_fingerprint_hash), p_limit: 5, p_window_seconds: 60
      });
      if (startLimitError) throw startLimitError;
      if (startAllowed !== true) return json(req, { error: "Too many pairing attempts. Try again in one minute." }, 429);
      const code = randomCode();
      const { data, error } = await admin.from("device_pairing_requests").insert({
        code_hash: await hash(code), secret_hash: body.pairing_secret_hash,
        device_fingerprint_hash: body.device_fingerprint_hash,
        device_name: String(body.device_name || "Web browser").slice(0, 100),
        device_type: body.device_type === "Tablet" ? "Tablet" : "Desktop",
        browser: String(body.browser || "").slice(0, 80),
        platform: String(body.platform || "").slice(0, 80),
        expires_at: new Date(Date.now() + 60_000).toISOString()
      }).select("id").single();
      if (error) throw error;
      return json(req, { pair_id: data.id, code, expires_in: 60 });
    }

    if (action === "poll" || action === "complete") {
      if (!body.pair_id || !/^\d{6}$/.test(String(body.code || "")) || !isHash(body.pairing_secret_hash)) return json(req, { error: "Invalid pairing proof." }, 400);
      const { data: pollAllowed, error: pollLimitError } = await admin.rpc("consume_linked_device_pairing_rate_limit", {
        p_bucket_key: await hash(action + ":" + body.pairing_secret_hash), p_limit: action === "poll" ? 30 : 5, p_window_seconds: 60
      });
      if (pollLimitError) throw pollLimitError;
      if (pollAllowed !== true) return json(req, { error: "Too many pairing requests. Try again in one minute." }, 429);
      const { data: pairing, error } = await admin.from("device_pairing_requests").select("*").eq("id", body.pair_id).maybeSingle();
      if (error) throw error;
      if (!pairing || pairing.expires_at <= new Date().toISOString() || pairing.code_hash !== await hash(String(body.code)) || pairing.secret_hash !== body.pairing_secret_hash) return json(req, { error: "Pairing request expired or invalid." }, 410);
      if (action === "poll") return json(req, { status: pairing.status });
      if (pairing.status !== "approved" || !pairing.approved_by) return json(req, { error: "This device has not been approved." }, 409);
      const { data: claimed, error: claimError } = await admin.from("device_pairing_requests").update({ status: "completing" }).eq("id", pairing.id).eq("status", "approved").select("*").maybeSingle();
      if (claimError) throw claimError;
      if (!claimed) return json(req, { error: "This pairing request is already being completed or was used." }, 409);
      try {
        const { data: account, error: accountError } = await admin.auth.admin.getUserById(claimed.approved_by);
        if (accountError || !account.user?.email) throw new Error("Approved account could not be loaded.");
        const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email: account.user.email });
        if (linkError || !link.properties?.hashed_token) throw new Error("Could not create a secure linked-device session.");
        const { data: verified, error: verifyError } = await anon.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "magiclink" });
        if (verifyError || !verified.session) throw new Error("Could not establish the linked-device session.");
        const { data: device, error: deviceError } = await admin.from("linked_devices").upsert({
          user_id: claimed.approved_by, device_fingerprint_hash: claimed.device_fingerprint_hash,
          device_name: claimed.device_name, device_type: claimed.device_type,
          browser: claimed.browser, platform: claimed.platform, last_seen_at: new Date().toISOString(), revoked_at: null
        }, { onConflict: "user_id,device_fingerprint_hash" }).select("id").single();
        if (deviceError) throw deviceError;
        const { error: finishError } = await admin.from("device_pairing_requests").update({ status: "completed", completed_at: new Date().toISOString(), device_id: device.id }).eq("id", claimed.id).eq("status", "completing");
        if (finishError) throw finishError;
        const { error: auditError } = await admin.from("security_events").insert({
          user_id: claimed.approved_by, event_type: "linked_device_added", severity: "info",
          summary: "A new linked device was added: " + claimed.device_name,
          metadata: { device_id: device.id, device_name: claimed.device_name, device_type: claimed.device_type, browser: claimed.browser, platform: claimed.platform },
          source: "smart-chat"
        });
        if (auditError) console.error("Could not write device-added security event", auditError);
        return json(req, { device_id: device.id, access_token: verified.session.access_token, refresh_token: verified.session.refresh_token, device_name: claimed.device_name });
      } catch (completionError) {
        await admin.from("device_pairing_requests").update({ status: "approved" }).eq("id", claimed.id).eq("status", "completing");
        throw completionError;
      }
    }

    if (!user) return json(req, { error: "Sign in is required." }, 401);
    if (action === "approve") {
      if (!/^\d{6}$/.test(String(body.code || ""))) return json(req, { error: "Enter the 6-digit linking code." }, 400);
      const { data: approveAllowed, error: approveLimitError } = await admin.rpc("consume_linked_device_pairing_rate_limit", {
        p_bucket_key: await hash("approve:" + user.id), p_limit: 5, p_window_seconds: 60
      });
      if (approveLimitError) throw approveLimitError;
      if (approveAllowed !== true) return json(req, { error: "Too many approval attempts. Try again in one minute." }, 429);
      const { data: approvedRows, error: approveError } = await admin.rpc("approve_linked_device_pairing", {
        p_code_hash: await hash(String(body.code)),
        p_user_id: user.id
      });
      if (approveError) {
        if (approveError.message?.includes("linked_device_limit_reached")) {
          return json(req, { error: "You already have five linked devices." }, 409);
        }
        throw approveError;
      }
      const approved = Array.isArray(approvedRows) ? approvedRows[0] : approvedRows;
      if (!approved) return json(req, { error: "Pairing code is invalid, expired, or already used." }, 410);
      return json(req, { status: "approved", device_name: approved.device_name });
    }
    if (action === "register_primary_e2ee_key") {
      const publicKey = String(body.public_key_spki || "");
      if (publicKey.length < 80 || publicKey.length > 2048 || !/^[A-Za-z0-9+/]+={0,2}$/.test(publicKey) || publicKey.length % 4 !== 0) {
        return json(req, { error: "Invalid primary-device public key." }, 400);
      }
      let keyBytes: Uint8Array;
      try {
        const binary = atob(publicKey);
        keyBytes = Uint8Array.from(binary, char => char.charCodeAt(0));
        await crypto.subtle.importKey("spki", keyBytes, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      } catch {
        return json(req, { error: "Public key is not a valid ECDSA P-256 SPKI key." }, 400);
      }
      const digest = await crypto.subtle.digest("SHA-256", keyBytes);
      const fingerprint = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase().match(/.{1,4}/g)!.join(" ");
      const { data: registered, error: registerError } = await admin.rpc("register_primary_e2ee_device_key", {
        p_user_id: user.id, p_public_key_spki: publicKey, p_fingerprint: fingerprint
      });
      if (registerError) throw registerError;
      if (registered !== true) return json(req, { error: "A different primary-device identity is already registered. Key replacement requires a separate verified recovery process." }, 409);
      return json(req, { registered: true, device_kind: "primary", fingerprint, algorithm: "ECDSA-P256" });
    }

    if (action === "list_contact_keys") {
      const { data: rateAllowed, error: rateError } = await admin.rpc("consume_linked_device_pairing_rate_limit", {
        p_bucket_key: await hash("e2ee-directory:" + user.id), p_limit: 20, p_window_seconds: 60
      });
      if (rateError) throw rateError;
      if (rateAllowed !== true) return json(req, { error: "Too many key-directory requests. Try again shortly." }, 429);
      const { data: memberships, error: membershipError } = await admin
        .from("conversation_members").select("conversation_id").eq("user_id", user.id).limit(1000);
      if (membershipError) throw membershipError;
      const conversationIds = [...new Set((memberships || []).map(row => row.conversation_id).filter(Boolean))];
      if (!conversationIds.length) return json(req, { contacts: [] });
      const { data: directConversations, error: directError } = await admin
        .from("conversations").select("id").in("id", conversationIds).eq("type", "direct").limit(250);
      if (directError) throw directError;
      const directIds = (directConversations || []).map(row => row.id);
      if (!directIds.length) return json(req, { contacts: [] });
      const { data: peers, error: peersError } = await admin
        .from("conversation_members").select("user_id,conversation_id")
        .in("conversation_id", directIds).neq("user_id", user.id).limit(500);
      if (peersError) throw peersError;
      const contactIds = [...new Set((peers || []).map(row => row.user_id).filter(Boolean))].slice(0, 100);
      if (!contactIds.length) return json(req, { contacts: [] });
      const [primaryResult, linkedResult] = await Promise.all([
        admin.from("e2ee_primary_device_keys").select("user_id,public_key_spki,fingerprint,key_algorithm,updated_at").in("user_id", contactIds),
        admin.from("linked_devices").select("id,user_id,device_name,e2ee_public_key,e2ee_fingerprint,e2ee_key_algorithm,e2ee_key_updated_at")
          .in("user_id", contactIds).is("revoked_at", null).not("e2ee_public_key", "is", null)
      ]);
      if (primaryResult.error) throw primaryResult.error;
      if (linkedResult.error) throw linkedResult.error;
      const contacts = contactIds.map(userId => {
        const keys = [];
        const primary = (primaryResult.data || []).find(row => row.user_id === userId);
        if (primary) keys.push({
          device_kind: "primary", device_id: null, device_name: "Primary device",
          public_key_spki: primary.public_key_spki, fingerprint: primary.fingerprint,
          key_algorithm: primary.key_algorithm, updated_at: primary.updated_at
        });
        for (const device of (linkedResult.data || []).filter(row => row.user_id === userId)) {
          keys.push({
            device_kind: "linked", device_id: device.id, device_name: device.device_name || "Linked device",
            public_key_spki: device.e2ee_public_key, fingerprint: device.e2ee_fingerprint,
            key_algorithm: device.e2ee_key_algorithm, updated_at: device.e2ee_key_updated_at
          });
        }
        return { user_id: userId, keys };
      });
      return json(req, { contacts });
    }

    if (action === "register_e2ee_key") {
      const deviceId = String(body.device_id || "");
      const publicKey = String(body.public_key_spki || "");
      if (!/^[0-9a-f-]{36}$/i.test(deviceId) || publicKey.length < 80 || publicKey.length > 2048 || !/^[A-Za-z0-9+/]+={0,2}$/.test(publicKey) || publicKey.length % 4 !== 0) {
        return json(req, { error: "Invalid device key registration payload." }, 400);
      }
      let keyBytes: Uint8Array;
      try {
        const binary = atob(publicKey);
        keyBytes = Uint8Array.from(binary, char => char.charCodeAt(0));
        await crypto.subtle.importKey("spki", keyBytes, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      } catch {
        return json(req, { error: "Public key is not a valid ECDSA P-256 SPKI key." }, 400);
      }
      const digest = await crypto.subtle.digest("SHA-256", keyBytes);
      const fingerprint = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase().match(/.{1,4}/g)!.join(" ");
      const { data: registered, error: registerError } = await admin.rpc("register_linked_device_e2ee_key", {
        p_device_id: deviceId,
        p_user_id: user.id,
        p_public_key: publicKey,
        p_fingerprint: fingerprint
      });
      if (registerError) throw registerError;
      if (registered !== true) return json(req, { error: "Device is not active for this account, or its identity key is already different. Key changes require a separate verified recovery process." }, 409);
      return json(req, { registered: true, device_id: deviceId, fingerprint, algorithm: "ECDSA-P256" });
    }
    if (action === "list") {
      const { data, error } = await admin.from("linked_devices").select("id,device_name,device_type,browser,platform,created_at,last_seen_at,revoked_at").eq("user_id", user.id).is("revoked_at", null).order("last_seen_at", { ascending: false });
      if (error) throw error;
      return json(req, { devices: data || [] });
    }
    if (action === "details") {
      const deviceId = String(body.device_id || "");
      if (!/^[0-9a-f-]{36}$/i.test(deviceId)) return json(req, { error: "Invalid device ID." }, 400);
      const { data: device, error: deviceError } = await admin.from("linked_devices")
        .select("id,user_id,device_name,device_type,browser,platform,created_at,last_seen_at,revoked_at,e2ee_fingerprint,e2ee_key_algorithm,e2ee_key_updated_at")
        .eq("id", deviceId).eq("user_id", user.id).maybeSingle();
      if (deviceError) throw deviceError;
      if (!device) return json(req, { error: "Device not found." }, 404);
      const { data: events, error: eventsError } = await admin.from("security_events")
        .select("id,event_type,severity,summary,metadata,created_at")
        .eq("user_id", user.id).contains("metadata", { device_id: deviceId })
        .order("created_at", { ascending: false }).limit(20);
      if (eventsError) throw eventsError;
      return json(req, { device, events: events || [] });
    }
    if (action === "rename") {
      const deviceId = String(body.device_id || "");
      const deviceName = String(body.device_name || "").trim();
      if (!/^[0-9a-f-]{36}$/i.test(deviceId) || deviceName.length < 2 || deviceName.length > 40 || /[\u0000-\u001f\u007f]/.test(deviceName)) {
        return json(req, { error: "Enter a device name between 2 and 40 characters." }, 400);
      }
      const { data: device, error: renameError } = await admin.from("linked_devices")
        .update({ device_name: deviceName }).eq("id", deviceId).eq("user_id", user.id).is("revoked_at", null)
        .select("id,device_name").maybeSingle();
      if (renameError) throw renameError;
      if (!device) return json(req, { error: "Active device not found." }, 404);
      const { error: auditError } = await admin.from("security_events").insert({
        user_id: user.id, event_type: "linked_device_renamed", severity: "info",
        summary: "Linked device renamed to " + deviceName,
        metadata: { device_id: deviceId, device_name: deviceName }, source: "smart-chat"
      });
      if (auditError) console.error("Could not write device rename security event", auditError);
      return json(req, { ok: true, device });
    }
    if (action === "touch" || action === "revoke") {
      const deviceId = String(body.device_id || "");
      if (!/^[0-9a-f-]{36}$/i.test(deviceId)) return json(req, { error: "Valid device ID is required." }, 400);
      if (action === "touch") {
        const { data: current, error: lookupError } = await admin.from("linked_devices")
          .select("id,revoked_at").eq("id", deviceId).eq("user_id", user.id).maybeSingle();
        if (lookupError) throw lookupError;
        if (!current || current.revoked_at) return json(req, { revoked: true, reason: current ? "device_revoked" : "device_not_registered" });
        const { data: touched, error: touchError } = await admin.from("linked_devices")
          .update({ last_seen_at: new Date().toISOString() }).eq("id", deviceId).eq("user_id", user.id)
          .is("revoked_at", null).select("id").maybeSingle();
        if (touchError) throw touchError;
        return json(req, { revoked: !touched, reason: touched ? null : "device_revoked" });
      }
      const { data, error } = await admin.from("linked_devices").update({ revoked_at: new Date().toISOString() })
        .eq("id", deviceId).eq("user_id", user.id).is("revoked_at", null).select("id,device_name").maybeSingle();
      if (error) throw error;
      if (data) {
        const { error: auditError } = await admin.from("security_events").insert({
          user_id: user.id, event_type: "linked_device_removed", severity: "warning",
          summary: "Linked device removed: " + data.device_name,
          metadata: { device_id: data.id, device_name: data.device_name }, source: "smart-chat"
        });
        if (auditError) console.error("Could not write device-removed security event", auditError);
      }
      return json(req, { revoked: !!data });
    }
    if (action === "revoke_all") {
      const { data: devices, error: listError } = await admin.from("linked_devices").select("id,device_name").eq("user_id", user.id).is("revoked_at", null);
      if (listError) throw listError;
      const { error } = await admin.from("linked_devices").update({ revoked_at: new Date().toISOString() }).eq("user_id", user.id).is("revoked_at", null);
      if (error) throw error;
      if (devices?.length) {
        const { error: auditError } = await admin.from("security_events").insert(devices.map(device => ({
          user_id: user.id, event_type: "linked_device_removed", severity: "warning",
          summary: "Linked device removed: " + device.device_name,
          metadata: { device_id: device.id, device_name: device.device_name, reason: "revoke_all" }, source: "smart-chat"
        })));
        if (auditError) console.error("Could not write bulk device-removal security events", auditError);
      }
      return json(req, { ok: true, removed_count: devices?.length || 0 });
    }
    return json(req, { error: "Unknown action." }, 400);
  } catch (error) {
    console.error("linked-device-pair error", error);
    return json(req, { error: "The linked-device request could not be completed." }, 500);
  }
});
