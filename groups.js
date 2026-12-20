import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

// Match the auth storage strategy used by Home and Chat so sessions
// created with "Remember Me" disabled remain available on this page.
const authStorage = {
  getItem(key) {
    return localStorage.getItem(key) ?? sessionStorage.getItem(key);
  },
  setItem(key, value) {
    const target = sessionStorage.getItem(key) && !localStorage.getItem(key)
      ? sessionStorage
      : localStorage;
    target.setItem(key, value);
  },
  removeItem(key) {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  }
};

const sb = createClient(
  "https://sbgppsuvajxvphuuzgbh.supabase.co",
  "sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storage: authStorage
    }
  }
);
const $ = (selector) => document.querySelector(selector);
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

const { data: { session } } = await sb.auth.getSession();
if (!session) {
  location.replace("./index.html");
  throw new Error("No session");
}
document.querySelectorAll(".nav-item").forEach((item) => {
  item.classList.toggle("active", item.dataset.tab === "messages");
});

const formButton = $("#create-group");
const notice = $("#notice");
const groupList = $("#groups");
const groupCount = $("#group-count");

async function loadGroups() {
  groupList.innerHTML = '<p class="hint">Inapakia Groups zako…</p>';
  const { data: memberships, error: memberError } = await sb
    .from("conversation_members")
    .select("conversation_id")
    .eq("user_id", session.user.id);
  if (memberError) throw memberError;

  const ids = [...new Set((memberships || []).map((row) => row.conversation_id))];
  if (!ids.length) {
    groupCount.textContent = "0";
    groupList.innerHTML = '<div class="groups-empty"><span>👥</span><strong>Bado huna Group</strong><p>Tengeneza Group kupitia Chat mpya ili uanze mazungumzo ya pamoja.</p></div>';
    return;
  }

  const { data: rows, error } = await sb
    .from("conversations")
    .select("id,title,last_message_at")
    .eq("type", "group")
    .in("id", ids)
    .order("last_message_at", { ascending: false, nullsFirst: false });
  if (error) throw error;

  groupCount.textContent = String(rows?.length || 0);
  groupList.innerHTML = rows?.length
    ? rows.map((group) => `
      <a class="groups-row" href="./chat.html?id=${encodeURIComponent(group.id)}">
        <span class="groups-avatar" aria-hidden="true">👥</span>
        <span class="groups-row-main">
          <strong>${esc(group.title || "Group")}</strong>
          <small>Fungua mazungumzo ya Group</small>
        </span>
        <span class="groups-open" aria-hidden="true">›</span>
      </a>`).join("")
    : '<div class="groups-empty"><span>👥</span><strong>Bado huna Group</strong><p>Tengeneza Group kupitia Chat mpya ili uanze mazungumzo ya pamoja.</p></div>';
}

formButton.addEventListener("click", async (event) => {
  event.preventDefault();
  const title = $("#group-name").value.trim();
  if (title.length < 2) {
    notice.textContent = "Jina la Group liwe na angalau herufi 2.";
    $("#group-name").focus();
    return;
  }

  formButton.disabled = true;
  formButton.textContent = "Inatengeneza Group…";
  notice.textContent = "";
  const args = {
    p_title: title,
    p_visibility: $("#group-visibility").value,
    p_join_policy: $("#group-join").value,
    p_history_visibility: $("#group-history").value,
    p_message_policy: $("#group-messages").value,
    p_roster_visibility: $("#group-roster").value,
    p_encryption_mode: $("#group-encryption").value,
    p_call_initiation: $("#group-call-init").value,
    p_call_mode: $("#group-call-mode").value,
    p_recording_policy: $("#group-recording").value
  };

  try {
    const { data, error } = await sb.rpc("create_smartchat_group", args);
    if (error) throw error;
    const conversationId = Array.isArray(data) ? data[0] : data;
    if (!conversationId) throw new Error("Group imetengenezwa bila kupata kitambulisho cha mazungumzo.");
    location.href = "./chat.html?id=" + encodeURIComponent(conversationId);
  } catch (error) {
    notice.textContent = error?.message || "Imeshindikana kutengeneza Group. Jaribu tena.";
    formButton.disabled = false;
    formButton.textContent = "Tengeneza Group";
  }
});

try {
  await loadGroups();
} catch (error) {
  groupCount.textContent = "—";
  groupList.innerHTML = '<p class="hint" role="alert">' + esc(error?.message || "Imeshindikana kupakia Groups.") + '</p>';
}
