import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const chatUrl = Deno.env.get("SUPABASE_URL") || "";
const chatAnon = Deno.env.get("SUPABASE_ANON_KEY") || "";
const chatService = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const zuneUrl = Deno.env.get("ZUNE_SUPABASE_URL") || "";
const zuneAnon = Deno.env.get("ZUNE_SUPABASE_ANON_KEY") || "";
if (![chatUrl, chatAnon, chatService, zuneUrl, zuneAnon].every(Boolean)) {
  throw new Error("Identity-link server configuration is incomplete.");
}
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
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (req.headers.get("origin") !== "https://mrnehemiah.github.io") return json({ error: "Origin not allowed." }, 403);
  try {
    const chatToken = (req.headers.get("authorization") || "").replace(/^Bearer\\s+/i, "").trim();
    const zuneToken = (req.headers.get("x-zune-authorization") || "").replace(/^Bearer\\s+/i, "").trim();
    if (!chatToken || !zuneToken || chatToken === chatAnon || zuneToken === zuneAnon) {
      return json({ error: "Both signed-in sessions are required." }, 401);
    }
    const [{ data: chat, error: chatError }, { data: zune, error: zuneError }] = await Promise.all([
      chatAuth.auth.getUser(chatToken), zuneAuth.auth.getUser(zuneToken)
    ]);
    if (chatError || !chat.user || zuneError || !zune.user) return json({ error: "One or both sessions are invalid or expired." }, 401);
    if (!chat.user.email_confirmed_at && !chat.user.phone_confirmed_at) return json({ error: "Verify the Smart Chat account before linking." }, 403);
    if (!zune.user.email_confirmed_at && !zune.user.phone_confirmed_at) return json({ error: "Verify the ZUNE account before linking." }, 403);

    const body = await req.json().catch(() => ({}));
    const action = typeof body?.action === "string" ? body.action : "";
    const chatUserId = chat.user.id;
    const zuneUserId = zune.user.id;

    if (action === "status") {
      const { data, error } = await admin.from("zune_identity_links")
        .select("id, linked_at").eq("smart_chat_user_id", chatUserId)
        .eq("zune_user_id", zuneUserId).is("revoked_at", null).maybeSingle();
      if (error) throw error;
      return json({ linked: Boolean(data), linked_at: data?.linked_at ?? null });
    }

    if (action === "link") {
      const [{ data: byChat, error: chatLookupError }, { data: byZune, error: zuneLookupError }] = await Promise.all([
        admin.from("zune_identity_links").select("id,zune_user_id")
          .eq("smart_chat_user_id", chatUserId).is("revoked_at", null).maybeSingle(),
        admin.from("zune_identity_links").select("id,smart_chat_user_id")
          .eq("zune_user_id", zuneUserId).is("revoked_at", null).maybeSingle()
      ]);
      if (chatLookupError) throw chatLookupError;
      if (zuneLookupError) throw zuneLookupError;
      if (byChat && byChat.zune_user_id !== zuneUserId) return json({ error: "This Smart Chat account is already linked to another ZUNE account." }, 409);
      if (byZune && byZune.smart_chat_user_id !== chatUserId) return json({ error: "This ZUNE account is already linked to another Smart Chat account." }, 409);

      if (!byChat && !byZune) {
        const { error } = await admin.from("zune_identity_links").insert({ smart_chat_user_id: chatUserId, zune_user_id: zuneUserId });
        if (error) {
          if (error.code === "23505") return json({ error: "One of these accounts is already linked. Refresh and check the connection status." }, 409);
          throw error;
        }
        const { error: auditError } = await admin.from("zune_identity_link_audit")
          .insert({ smart_chat_user_id: chatUserId, zune_user_id: zuneUserId, action: "linked" });
        if (auditError) throw auditError;
      }
      const { error: attachError } = await admin.from("zune_system_notifications")
        .update({ recipient_id: chatUserId }).eq("recipient_zune_user_id", zuneUserId).is("recipient_id", null);
      if (attachError) throw attachError;
      return json({ linked: true, already_linked: Boolean(byChat && byZune) });
    }

    if (action === "unlink") {
      const { data: link, error: lookupError } = await admin.from("zune_identity_links")
        .select("id").eq("smart_chat_user_id", chatUserId).eq("zune_user_id", zuneUserId)
        .is("revoked_at", null).maybeSingle();
      if (lookupError) throw lookupError;
      if (!link) return json({ linked: false, already_unlinked: true });

      const { error: detachError } = await admin.from("zune_system_notifications")
        .update({ recipient_id: null }).eq("recipient_zune_user_id", zuneUserId).eq("recipient_id", chatUserId);
      if (detachError) throw detachError;
      const { error: revokeError } = await admin.from("zune_identity_links")
        .update({ revoked_at: new Date().toISOString() }).eq("id", link.id).is("revoked_at", null);
      if (revokeError) throw revokeError;
      const { error: auditError } = await admin.from("zune_identity_link_audit")
        .insert({ smart_chat_user_id: chatUserId, zune_user_id: zuneUserId, action: "unlinked" });
      if (auditError) throw auditError;
      return json({ linked: false, unlinked: true });
    }

    return json({ error: "Unsupported action. Use link, unlink, or status." }, 400);
  } catch (error) {
    console.error("zune-account-link:", error instanceof Error ? error.message : "unknown error");
    return json({ error: "Accounts could not be linked. Try again or contact support." }, 500);
  }
});
