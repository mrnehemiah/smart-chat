import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function toBase64(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}
function fromBase64(value: string) {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}
async function signatureFor(payload: unknown, secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const signature = await crypto.subtle.sign("HMAC", key, bytes);
  return toBase64(new Uint8Array(signature));
}
async function allRows(makeQuery: () => any, pageSize = 1000) {
  const rows: any[] = [];
  for (let offset = 0; offset < 100000; offset += pageSize) {
    const { data, error } = await makeQuery().range(offset, offset + pageSize - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}
async function optionalRows(makeQuery: () => any) {
  try {
    const { data, error } = await makeQuery();
    if (error) {
      if (error.code === "42P01" || error.code === "PGRST205") return [];
      throw error;
    }
    return data || [];
  } catch (error) {
    console.warn("Optional backup table unavailable", error);
    return [];
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return json({ error: "Server backup configuration is incomplete" }, 503);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "Authentication required" }, 401);
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return json({ error: "Invalid or expired session" }, 401);
  const user = authData.user;
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  try {
    const body = await req.json();
    if (body.action === "export") {
      const memberships = await allRows(() =>
        admin.from("conversation_members")
          .select("conversation_id,user_id,role,joined_at,archived_at,muted_until")
          .eq("user_id", user.id)
          .order("joined_at", { ascending: true })
      );
      const ids = memberships.map((x) => x.conversation_id);
      if (!ids.length) {
        const payload = { format: "smartchat-full-backup-v1", createdAt: new Date().toISOString(), userId: user.id, memberships: [], allMembers: [], conversations: [], messages: [], mediaFiles: [], settings: null, folders: [], folderConversations: [], conversationPreferences: [], hiddenMessages: [], deletedConversations: [] };
        return json({ payload, signature: await signatureFor(payload, serviceKey) });
      }
      const conversations = await allRows(() =>
        admin.from("conversations").select("id,type,title,photo_url,created_by,created_at,updated_at,last_message_at").in("id", ids)
      );
      const allMembers = await allRows(() =>
        admin.from("conversation_members").select("conversation_id,user_id,role,joined_at,archived_at,muted_until").in("conversation_id", ids)
      );
      const messages = await allRows(() =>
        admin.from("messages").select("id,conversation_id,sender_id,message_type,body,media_path,media_name,media_mime_type,media_size_bytes,reply_to_id,forwarded_from_id,edited_at,deleted_at,created_at,expires_at").in("conversation_id", ids).order("created_at", { ascending: true })
      );
      const [settings, folders, folderConversations, conversationPreferences, hiddenMessages, deletedConversations] = await Promise.all([
        optionalRows(() => admin.from("user_chat_settings").select("settings,updated_at").eq("user_id", user.id).limit(1)),
        optionalRows(() => admin.from("chat_folders").select("id,user_id,name,sort_order,created_at").eq("user_id", user.id)),
        optionalRows(() => admin.from("chat_folder_conversations").select("user_id,conversation_id,folder_id,created_at").eq("user_id", user.id)),
        optionalRows(() => admin.from("chat_conversation_preferences").select("user_id,conversation_id,settings,updated_at").eq("user_id", user.id)),
        optionalRows(() => admin.from("user_hidden_messages").select("user_id,message_id,hidden_at").eq("user_id", user.id)),
        optionalRows(() => admin.from("user_deleted_conversations").select("user_id,conversation_id,deleted_at").eq("user_id", user.id)),
      ]);
      const mediaFiles: any[] = [];
      let totalMediaBytes = 0;
      for (const message of messages) {
        if (!message.media_path) continue;
        const { data, error } = await admin.storage.from("chat-media").download(message.media_path);
        if (error) throw new Error("Unable to include media " + message.media_name + ": " + error.message);
        const bytes = new Uint8Array(await data.arrayBuffer());
        totalMediaBytes += bytes.byteLength;
        if (totalMediaBytes > 100 * 1024 * 1024) return json({ error: "Backup media exceeds the 100 MB limit. Export smaller chat groups." }, 413);
        mediaFiles.push({ path: message.media_path, ownerUserId: message.sender_id, name: message.media_name, mimeType: message.media_mime_type, base64: toBase64(bytes) });
      }
      const payload = {
        format: "smartchat-full-backup-v1",
        createdAt: new Date().toISOString(),
        userId: user.id,
        memberships,
        allMembers,
        conversations,
        messages,
        mediaFiles,
        mediaIncluded: true,
        settings: settings[0]?.settings || null,
        folders,
        folderConversations,
        conversationPreferences,
        hiddenMessages,
        deletedConversations,
      };
      return json({ payload, signature: await signatureFor(payload, serviceKey) });
    }

    if (body.action === "restore") {
      const payload = body.payload;
      const signature = body.signature;
      if (!payload || payload.format !== "smartchat-full-backup-v1" || payload.userId !== user.id || typeof signature !== "string") {
        return json({ error: "Invalid backup package" }, 400);
      }
      const expected = await signatureFor(payload, serviceKey);
      if (expected !== signature) return json({ error: "Backup signature is invalid or the package was modified" }, 403);

      const currentMemberships = await allRows(() =>
        admin.from("conversation_members").select("conversation_id,user_id,role").eq("user_id", user.id)
      );
      const allowedIds = new Set(currentMemberships.map((x) => x.conversation_id));
      const memberIds = new Map<string, Set<string>>();
      for (const row of (payload.allMembers || [])) {
        if (!memberIds.has(row.conversation_id)) memberIds.set(row.conversation_id, new Set());
        memberIds.get(row.conversation_id)!.add(row.user_id);
      }
      const restorableMessages = (payload.messages || []).filter((m: any) =>
        allowedIds.has(m.conversation_id) && memberIds.get(m.conversation_id)?.has(m.sender_id)
      );
      const { error: messageError } = restorableMessages.length
        ? await admin.from("messages").upsert(restorableMessages, { onConflict: "id", ignoreDuplicates: true })
        : { error: null };
      if (messageError) throw messageError;

      let restoredMedia = 0;
      for (const media of (payload.mediaFiles || [])) {
        if (!allowedIds.has((payload.messages || []).find((m: any) => m.media_path === media.path)?.conversation_id)) continue;
        if (media.path.split("/")[0] !== media.ownerUserId) continue;
        const { error } = await admin.storage.from("chat-media").upload(media.path, fromBase64(media.base64), {
          contentType: media.mimeType || "application/octet-stream",
          upsert: false,
        });
        if (!error) restoredMedia++;
        else if (!String(error.message || "").toLowerCase().includes("already exists")) console.warn("Media restore skipped", error.message);
      }

      const { error: deletedError } = await admin.from("user_deleted_conversations").delete().eq("user_id", user.id).in("conversation_id", [...allowedIds]);
      if (deletedError && deletedError.code !== "42P01" && deletedError.code !== "PGRST205") throw deletedError;

      if (payload.settings) {
        const { error } = await admin.from("user_chat_settings").upsert({ user_id: user.id, settings: payload.settings, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
        if (error && error.code !== "42P01" && error.code !== "PGRST205") throw error;
      }
      for (const folder of (payload.folders || [])) {
        if (folder.user_id !== user.id) continue;
        const { error } = await admin.from("chat_folders").upsert(folder, { onConflict: "id" });
        if (error && error.code !== "42P01" && error.code !== "PGRST205") throw error;
      }
      for (const link of (payload.folderConversations || [])) {
        if (link.user_id !== user.id || !allowedIds.has(link.conversation_id)) continue;
        const { error } = await admin.from("chat_folder_conversations").upsert(link, { onConflict: "user_id,conversation_id" });
        if (error && error.code !== "42P01" && error.code !== "PGRST205") throw error;
      }
      for (const pref of (payload.conversationPreferences || [])) {
        if (pref.user_id !== user.id || !allowedIds.has(pref.conversation_id)) continue;
        const { error } = await admin.from("chat_conversation_preferences").upsert(pref, { onConflict: "user_id,conversation_id" });
        if (error && error.code !== "42P01" && error.code !== "PGRST205") throw error;
      }
      return json({ restoredMessages: restorableMessages.length, restoredMedia, restoredConversations: allowedIds.size });
    }
    return json({ error: "Unsupported action" }, 400);
  } catch (error) {
    console.error("chat-backup error", error);
    return json({ error: error instanceof Error ? error.message : "Backup operation failed" }, 500);
  }
});