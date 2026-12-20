import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const SUPABASE_URL = "https://sbgppsuvajxvphuuzgbh.supabase.co";
const SUPABASE_KEY = "sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy";
const FUNCTION_URL = SUPABASE_URL + "/functions/v1/linked-device-pair";
const deviceId = localStorage.getItem("smartchat-linked-device-record-id");

if (deviceId) {
  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storage: {
        getItem: key => localStorage.getItem(key) ?? sessionStorage.getItem(key),
        setItem: (key, value) => (sessionStorage.getItem(key) && !localStorage.getItem(key) ? sessionStorage : localStorage).setItem(key, value),
        removeItem: key => { localStorage.removeItem(key); sessionStorage.removeItem(key); }
      }
    }
  });

  let checking = false;
  async function heartbeat() {
    if (checking || document.visibilityState === "hidden") return;
    checking = true;
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return;
      const response = await fetch(FUNCTION_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_KEY,
          "Authorization": "Bearer " + session.access_token
        },
        body: JSON.stringify({ action: "touch", device_id: deviceId })
      });
      const result = await response.json().catch(() => ({}));
      if (response.ok && result.revoked) {
        await sb.auth.signOut({ scope: "local" });
        localStorage.removeItem("smartchat-linked-device-record-id");
        localStorage.removeItem("smartchat-linked-device-id");
        location.replace("./index.html?device=revoked");
      }
    } catch (error) {
      console.warn("Linked device heartbeat failed:", error);
    } finally {
      checking = false;
    }
  }

  heartbeat();
  window.setInterval(heartbeat, 30000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") heartbeat();
  });
  sb.auth.onAuthStateChange(event => {
    if (event === "TOKEN_REFRESHED" || event === "SIGNED_IN") heartbeat();
  });
}
