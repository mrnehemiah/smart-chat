import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const secret = Deno.env.get("ZUNE_EVENT_INGEST_SECRET") || "";
if (!supabaseUrl || !serviceKey || !secret) throw new Error("Central messaging server configuration is incomplete.");
const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const encoder = new TextEncoder();
const allowedSources = new Set(["marketplace", "admin", "seller", "delivery", "account", "music"]);
const allowedCategories = new Set(["orders", "payments", "delivery", "account", "security", "seller", "admin", "music", "promotions", "support", "system"]);
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

function hex(bytes: Uint8Array) { return [...bytes].map(v => v.toString(16).padStart(2, "0")).join(""); }
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function sign(value: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value))));
}
function text(value: unknown, max: number) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function validActionPath(value: string) {
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") && !/[\r\n]/.test(value);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const timestamp = req.headers.get("x-zune-event-timestamp") || "";
    const supplied = (req.headers.get("x-zune-event-signature") || "").replace(/^sha256=/i, "").toLowerCase();
    const seconds = Number(timestamp);
    if (!/^\d{10}$/.test(timestamp) || !Number.isFinite(seconds) || Math.abs(Date.now() / 1000 - seconds) > 300) {
      return json({ error: "Stale or invalid event timestamp." }, 401);
    }
    const raw = await req.text();
    if (raw.length > 16384) return json({ error: "Event payload too large." }, 413);
    const expected = await sign(timestamp + "." + raw);
    if (!/^[a-f0-9]{64}$/.test(supplied) || !safeEqual(expected, supplied)) return json({ error: "Invalid event signature." }, 401);

    const event = JSON.parse(raw);
    const source = text(event.source_app, 20);
    const sourceEventId = text(event.source_event_id, 160);
    const recipientZuneId = text(event.recipient_zune_user_id, 64);
    const eventType = text(event.event_type, 80);
    const category = text(event.category, 30);
    const priority = text(event.priority || "normal", 20);
    const titleSw = text(event.title_sw, 160), bodySw = text(event.body_sw, 1200);
    const titleEn = text(event.title_en, 160), bodyEn = text(event.body_en, 1200);
    const actionPath = text(event.action_path || "/smart-chat/home.html", 500);
    if (!allowedSources.has(source) || !sourceEventId || !/^[0-9a-f-]{36}$/i.test(recipientZuneId) ||
        !/^[a-z][a-z0-9_.-]{1,79}$/.test(eventType) || !allowedCategories.has(category) ||
        !["normal", "important", "security"].includes(priority) || !titleSw || !titleEn ||
        !validActionPath(actionPath)) return json({ error: "Invalid event contract." }, 400);

    const { data: link, error: linkError } = await admin.from("zune_identity_links")
      .select("smart_chat_user_id").eq("zune_user_id", recipientZuneId).is("revoked_at", null).maybeSingle();
    if (linkError) throw linkError;
    // Keep events for unlinked recipients pending; the verified link flow
    // assigns them to the correct Smart Chat account later.
    const { data, error } = await admin.from("zune_system_notifications").upsert({
      source_app: source, source_event_id: sourceEventId,
      recipient_zune_user_id: recipientZuneId, recipient_id: link?.smart_chat_user_id || null,
      event_type: eventType, category, priority, title_sw: titleSw, body_sw: bodySw,
      title_en: titleEn, body_en: bodyEn, action_path: actionPath, metadata: {},
      occurred_at: typeof event.occurred_at === "string" && !Number.isNaN(Date.parse(event.occurred_at)) ? event.occurred_at : new Date().toISOString()
    }, { onConflict: "source_app,source_event_id", ignoreDuplicates: true }).select("id").maybeSingle();
    if (error) throw error;
    return json({ accepted: true, pending_link: !link, duplicate: !data, notification_id: data?.id || null });
  } catch (error) {
    console.error("zune-event-ingest:", error instanceof Error ? error.message : "unknown error");
    return json({ error: "Event could not be processed." }, 500);
  }
});
