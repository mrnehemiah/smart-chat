import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!url || !anonKey || !serviceKey || !token) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const authClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: jobs, error: claimError } = await admin.rpc("claim_expired_media_cleanup", { p_limit: 50 });
  if (claimError) {
    return new Response(JSON.stringify({ error: "Could not claim cleanup jobs" }), {
      status: 500, headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  let removed = 0;
  let failed = 0;
  for (const job of jobs || []) {
    try {
      const { error } = await admin.storage.from(job.bucket_id).remove([job.object_path]);
      if (error) throw error;
      const { error: updateError } = await admin
        .from("expired_media_cleanup_queue")
        .update({ processed_at: new Date().toISOString(), last_error: null })
        .eq("id", job.id);
      if (updateError) throw updateError;
      removed++;
    } catch (error) {
      failed++;
      await admin.from("expired_media_cleanup_queue")
        .update({ claimed_at: null, last_error: String(error).slice(0, 1000) })
        .eq("id", job.id);
    }
  }

  return new Response(JSON.stringify({
    success: true,
    authenticated: true,
    processed: removed,
    failed,
  }), { headers: { ...cors, "Content-Type": "application/json" } });
});
