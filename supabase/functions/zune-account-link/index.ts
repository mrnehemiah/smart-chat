import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const chatUrl = Deno.env.get("SUPABASE_URL") || "";
const chatAnon = Deno.env.get("SUPABASE_ANON_KEY") || "";
const chatService = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const zuneUrl = Deno.env.get("ZUNE_SUPABASE_URL") || "";
const zuneAnon = Deno.env.get("ZUNE_SUPABASE_ANON_KEY") || "";
if (![chatUrl, chatAnon, chatService, zuneUrl, zuneAnon].every(Boolean)) throw new Error("Identity-link server configuration is incomplete.");
const chatAuth = createClient(chatUrl, chatAnon, { auth: { persistSession: false, autoRefreshToken: false } });
const zuneAuth = createClient(zuneUrl, zuneAnon, { auth: { persistSession: false, autoRefreshToken: false } });
const admin = createClient(chatUrl, chatService, { auth: { persistSession: false, autoRefreshToken: false } });
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://mrnehemiah.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-zune-authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Vary": "Origin"
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const chatToken = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const zuneToken = (req.headers.get("x-zune-authorization") || "").replace(/^Bearer\s+/i, "");
    if (!chatToken || !zuneToken || chatToken === chatAnon || zuneToken === zuneAnon) return json({ error: "Both signed-in sessions are required." }, 401);
    const [{ data: chat, error: chatError }, { data: zune, error: zuneError }] = await Promise.all([
      chatAuth.auth.getUser(chatToken), zuneAuth.auth.getUser(zuneToken)
    ]);
    if (chatError || !chat.user || zuneError || !zune.user) return json({ error: "One or both sessions are invalid." }, 401);
    if (!chat.user.email_confirmed_at && !chat.user.phone_confirmed_at) return json({ error: "Verify the Smart Chat account before linking." }, 403);
    if (!zune.user.email_confirmed_at && !zune.user.phone_confirmed_at) return json({ error: "Verify the ZUNE Account before linking." }, 403);
    const body = await req.json().catch(() => ({}));
    const action = ["unlink", "status"].includes(body?.action) ? body.action : "link";
    if (action === "status") {
      const { data, error } = await admin.from("zune_identity_links")
        .select("id,linked_at").eq("smart_chat_user_id", chat.user.id)
        .eq("zune_user_id", zune.user.id).is("revoked_at", null).maybeSingle();
      if (error) throw error;
      return json({ linked: Boolean(data), linked_at: data?.linked_at || null });
    }
    if (action === "unlink") {
      const { data, error } = await admin.from("zune_identity_links")
        .update({ revoked_at: new Date().toISOString() })
        .eq("smart_chat_user_id", chat.user.id).eq("zune_user_id", zune.user.id)
        .is("revoked_at", null).select("id").maybeSingle();
      if (error) throw error;
      return json({ linked: false, unlinked: Boolean(data) });
    }

    const [{ data: existingChat, error: existingChatError }, { data: existingZune, error: existingZuneError }] = await Promise.all([
      admin.from("zune_identity_links").select("id,zune_user_id,revoked_at").eq("smart_chat_user_id", chat.user.id).is("revoked_at", null).maybeSingle(),
      admin.from("zune_identity_links").select("id,smart_chat_user_id,revoked_at").eq("zune_user_id", zune.user.id).is("revoked_at", null).maybeSingle()
    ]);
    if (existingChatError) throw existingChatError;
    if (existingZuneError) throw existingZuneError;
    if (existingChat && existingChat.zune_user_id !== zune.user.id) return json({ error: "This Smart Chat account is already linked to another ZUNE account." }, 409);
    if (existingZune && existingZune.smart_chat_user_id !== chat.user.id) return json({ error: "This ZUNE account is already linked to another Smart Chat account." }, 409);
    if (!existingChat || !existingZune) {
      const { error } = await admin.from("zune_identity_links").insert({
        smart_chat_user_id: chat.user.id, zune_user_id: zune.user.id, linked_at: new Date().toISOString()
      });
      if (error) throw error;
    }
    const { error: pendingError } = await admin.from("zune_system_notifications")
      .update({ recipient_id: chat.user.id })
      .eq("recipient_zune_user_id", zune.user.id).is("recipient_id", null);
    if (pendingError) throw pendingError;
    return json({ linked: true, already_linked: Boolean(existingChat && existingZune) });
  } catch (error) {
    console.error("zune-account-link:", error instanceof Error ? error.message : "unknown error");
    return json({ error: "Accounts could not be linked." }, 500);
  }
});
