import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import webpush from "npm:web-push@3.6.7";

const url = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const vapidPublic = Deno.env.get("VAPID_PUBLIC_KEY") || "";
const vapidPrivate = Deno.env.get("VAPID_PRIVATE_KEY") || "";
const vapidSubject = Deno.env.get("VAPID_SUBJECT") || "mailto:support@smartchat.app";
const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const anon = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
const allowedOrigins = new Set(["https://mrnehemiah.github.io", "http://localhost:5500", "http://127.0.0.1:5500"]);
const headers = (req: Request) => {
  const origin = req.headers.get("Origin") || "";
  const h = new Headers({ "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json", "Cache-Control": "no-store", "Vary": "Origin" });
  if (allowedOrigins.has(origin)) h.set("Access-Control-Allow-Origin", origin);
  return h;
};
const json = (req: Request, body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: headers(req) });
async function signedInUser(req: Request) {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || token === anonKey) return null;
  const { data, error } = await anon.auth.getUser(token);
  return error ? null : data.user;
}
function validSubscription(value: any) {
  try {
    const endpoint = new URL(value?.endpoint);
    return endpoint.protocol === "https:" && endpoint.href.length <= 2048 &&
      typeof value?.keys?.p256dh === "string" && value.keys.p256dh.length >= 20 &&
      typeof value?.keys?.auth === "string" && value.keys.auth.length >= 10;
  } catch { return false; }
}
function configured() { return Boolean(vapidPublic && vapidPrivate); }

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: headers(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);
  try {
    const user = await signedInUser(req);
    if (!user) return json(req, { error: "Sign in is required." }, 401);
    const body = await req.json();
    const action = String(body.action || "");

    if (action === "public_key") {
      return json(req, { public_key: configured() ? vapidPublic : null, configured: configured() });
    }

    if (action === "subscribe") {
      if (!configured()) return json(req, { error: "VAPID keys are not configured on the server yet." }, 503);
      if (!validSubscription(body.subscription)) return json(req, { error: "Invalid push subscription." }, 400);
      const subscription = body.subscription;
      const { data, error } = await admin.from("push_subscriptions").upsert({
        user_id: user.id, endpoint: subscription.endpoint,
        keys: { p256dh: subscription.keys.p256dh, auth: subscription.keys.auth },
        device_name: String(body.device_name || "Browser device").slice(0, 120),
        updated_at: new Date().toISOString(), last_seen_at: new Date().toISOString(), revoked_at: null
      }, { onConflict: "user_id,endpoint" }).select("id").single();
      if (error) throw error;
      return json(req, { subscribed: true, subscription_id: data.id });
    }

    if (action === "list") {
      const { data, error } = await admin.from("push_subscriptions")
        .select("id,device_name,created_at,last_seen_at").eq("user_id", user.id)
        .is("revoked_at", null).order("last_seen_at", { ascending: false });
      if (error) throw error;
      return json(req, { devices: (data || []).map(row => ({ endpoint_id: row.id, device_name: row.device_name, created_at: row.created_at, last_seen_at: row.last_seen_at })) });
    }

    if (action === "unsubscribe") {
      const id = String(body.endpoint_id || "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json(req, { error: "Invalid push device ID." }, 400);
      const { data, error } = await admin.from("push_subscriptions").update({ revoked_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", id).eq("user_id", user.id).is("revoked_at", null).select("id").maybeSingle();
      if (error) throw error;
      return json(req, { removed: Boolean(data) });
    }

    if (action === "message") {
      if (!configured()) return json(req, { sent: 0, configured: false });
      const conversationId = String(body.conversation_id || "");
      const messageId = String(body.message_id || "");
      if (!/^[0-9a-f-]{36}$/i.test(conversationId) || !/^[0-9a-f-]{36}$/i.test(messageId)) return json(req, { error: "Invalid message reference." }, 400);
      const { data: message, error: messageError } = await admin.from("messages")
        .select("id,conversation_id,sender_id,body,message_type").eq("id", messageId)
        .eq("conversation_id", conversationId).maybeSingle();
      if (messageError) throw messageError;
      if (!message || message.sender_id !== user.id) return json(req, { error: "Message not found or sender mismatch." }, 404);
      const [{ data: conversation, error: conversationError }, { data: members, error: memberError }, { data: senderProfile, error: senderError }] = await Promise.all([
        admin.from("conversations").select("id,type,title").eq("id", conversationId).maybeSingle(),
        admin.from("conversation_members").select("user_id,muted_until").eq("conversation_id", conversationId).neq("user_id", user.id),
        admin.from("profiles").select("display_name").eq("id", user.id).maybeSingle()
      ]);
      if (conversationError) throw conversationError;
      if (memberError) throw memberError;
      if (senderError) throw senderError;
      if (!conversation || !members?.length) return json(req, { sent: 0 });
      const recipients = members.map(row => row.user_id);
      const [{ data: globals, error: globalError }, { data: overrides, error: overrideError }, { data: devices, error: devicesError }] = await Promise.all([
        admin.from("notification_preferences").select("user_id,preferences").in("user_id", recipients),
        admin.from("chat_conversation_preferences").select("user_id,settings").eq("conversation_id", conversationId).in("user_id", recipients),
        admin.from("push_subscriptions").select("id,user_id,endpoint,keys").in("user_id", recipients).is("revoked_at", null)
      ]);
      if (globalError) throw globalError;
      if (overrideError) throw overrideError;
      if (devicesError) throw devicesError;
      const globalByUser = new Map((globals || []).map(row => [row.user_id, row.preferences || {}]));
      const overrideByUser = new Map((overrides || []).map(row => [row.user_id, row.settings?.notifications || {}]));
      const title = conversation.type === "group" ? (conversation.title || "Smart Chat group") : (senderProfile?.display_name || "New message");
      const senderName = senderProfile?.display_name || "Someone";
      const payloads = [];
      for (const member of members) {
        if (member.muted_until && new Date(member.muted_until).getTime() > Date.now()) continue;
        const global = globalByUser.get(member.user_id) || {};
        const push = global.push || {};
        const custom = overrideByUser.get(member.user_id) || {};
        if (push.enabled === false || (conversation.type === "group" ? (push.groups === false || global.groups?.enabled === false || global.groups?.mode === "off") : (push.messages === false || global.messages?.enabled === false))) continue;
        if (custom.enabled === false || custom.muted === true) continue;
        const privateMode = push.privacy !== "full" || custom.preview === false;
        const senderOnly = push.privacy === "sender" || custom.preview === false;
        let text = "You have a new message.";
        if (!privateMode && message.message_type === "text") text = String(message.body || "New message").slice(0, 180);
        else if (senderOnly) text = "New message from " + senderName;
        else if (conversation.type === "group") text = "New activity in " + (conversation.title || "your group");
        for (const device of (devices || []).filter(row => row.user_id === member.user_id)) {
          payloads.push({ device, payload: { title, body: text, tag: "sc-" + conversationId, conversation_id: conversationId, url: "./chat.html?id=" + encodeURIComponent(conversationId) } });
        }
      }
      const webPush = webpush as any;
      webPush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);
      let sent = 0, removed = 0;
      const results = await Promise.all(payloads.map(async item => {
        try {
          await webPush.sendNotification({ endpoint: item.device.endpoint, keys: item.device.keys }, JSON.stringify(item.payload), { TTL: 60 * 60 });
          sent++;
        } catch (error: any) {
          const status = Number(error?.statusCode || error?.status || 0);
          if (status === 404 || status === 410) {
            await admin.from("push_subscriptions").update({ revoked_at: new Date().toISOString() }).eq("id", item.device.id);
            removed++;
          } else console.warn("Web Push delivery failed", status, error?.message || error);
        }
      }));
      return json(req, { sent, removed, attempted: payloads.length });
    }
    return json(req, { error: "Unknown action." }, 400);
  } catch (error) {
    console.error("push-notifications error", error);
    return json(req, { error: "Push notification request could not be completed." }, 500);
  }
});
