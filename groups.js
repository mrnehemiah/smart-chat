import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const authStorage = {
  getItem: key => localStorage.getItem(key) ?? sessionStorage.getItem(key),
  setItem(key, value) {
    (sessionStorage.getItem(key) && !localStorage.getItem(key) ? sessionStorage : localStorage).setItem(key, value);
  },
  removeItem: key => { localStorage.removeItem(key); sessionStorage.removeItem(key); }
};
const sb = createClient(
  "https://sbgppsuvajxvphuuzgbh.supabase.co",
  "sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy",
  { auth: { persistSession: true, autoRefreshToken: true, storage: authStorage } }
);
const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? "").replace(/[&<>"]/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"
}[char]));
const MAX_GROUP_MEMBERS = 1024;
const { data: { session } } = await sb.auth.getSession();
if (!session) {
  location.replace("./index.html");
  throw new Error("Authentication required");
}

const me = session.user.id;
const selected = new Map();
let contacts = [];
let photo = null;
let photoPreviewUrl = null;

function notice(message, isError = false) {
  const target = $("#notice");
  target.textContent = message;
  target.dataset.state = isError ? "error" : "info";
}
function step(number) {
  document.querySelectorAll(".group-step").forEach(panel => {
    const active = Number(panel.dataset.step) === number;
    panel.hidden = !active;
    if (active) panel.setAttribute("aria-current", "step");
    else panel.removeAttribute("aria-current");
  });
  document.querySelectorAll("[data-step-indicator]").forEach(item => {
    const active = Number(item.dataset.stepIndicator) === number;
    item.classList.toggle("active", active);
    if (active) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
  });
  const activePanel = document.querySelector('.group-step[data-step="' + number + '"]');
  $("#group-wizard").scrollIntoView({ behavior: "smooth", block: "start" });
  activePanel?.querySelector("h3")?.focus({ preventScroll: true });
}
function selectedUI() {
  $("#selected-contacts").innerHTML = [...selected.values()].map(profile =>
    `<button type="button" class="selected-contact" data-remove="${esc(profile.id)}" aria-label="Remove ${esc(profile.display_name || profile.username)}">${esc(profile.display_name || profile.username)} ×</button>`
  ).join("");
  $("#selection-count").textContent = `${selected.size} selected · ${selected.size + 1}/${MAX_GROUP_MEMBERS} members including you`;
  $("#group-next-1").disabled = selected.size < 1 || selected.size + 1 > MAX_GROUP_MEMBERS;
}
function contactUI() {
  const query = $("#contact-search").value.toLowerCase().trim();
  const rows = contacts.filter(profile =>
    !selected.has(profile.id) &&
    (!query ||
      (profile.display_name || "").toLowerCase().includes(query) ||
      (profile.username || "").toLowerCase().includes(query))
  );
  $("#contact-results").innerHTML = rows.map(profile => {
    const name = profile.display_name || profile.username || "Smart Chat user";
    const disabled = selected.size + 1 >= MAX_GROUP_MEMBERS;
    return `<button type="button" class="contact-option" data-add="${esc(profile.id)}" ${disabled ? "disabled" : ""}>
      <span class="contact-avatar">${esc(name.slice(0, 1).toUpperCase())}</span>
      <span><b>${esc(name)}</b><small>@${esc(profile.username || "user")}</small></span>
      <span aria-hidden="true">＋</span>
    </button>`;
  }).join("") || '<p class="hint">No matching contacts found.</p>';
}
$("#contact-results").addEventListener("click", event => {
  const button = event.target.closest("[data-add]");
  if (!button || selected.size + 1 >= MAX_GROUP_MEMBERS) return;
  const profile = contacts.find(item => item.id === button.dataset.add);
  if (profile) selected.set(profile.id, profile);
  selectedUI();
  contactUI();
});
$("#selected-contacts").addEventListener("click", event => {
  const button = event.target.closest("[data-remove]");
  if (!button) return;
  selected.delete(button.dataset.remove);
  selectedUI();
  contactUI();
});
$("#contact-search").addEventListener("input", contactUI);

$("#import-device-contacts").addEventListener("click", async () => {
  const button = $("#import-device-contacts");
  if (!navigator.contacts?.select) {
    notice("Phone contact import is not supported in this browser. Search Smart Chat profiles below.");
    return;
  }
  button.disabled = true;
  button.textContent = "Reading contacts…";
  try {
    const picked = await navigator.contacts.select(["name", "tel"], { multiple: true });
    const numbers = [...new Set(picked.flatMap(contact => contact.tel || [])
      .map(value => String(value).replace(/[\s().-]/g, ""))
      .filter(value => /^\+[0-9]{8,15}$/.test(value)))];
    if (!numbers.length) {
      notice("No valid international phone numbers were selected.");
      return;
    }
    const matches = [];
    for (let index = 0; index < numbers.length; index += 100) {
      const result = await sb.rpc("match_smartchat_contacts", {
        p_user_id: me,
        p_phone_numbers: numbers.slice(index, index + 100)
      });
      if (result.error) throw result.error;
      matches.push(...(result.data || []));
    }
    for (const profile of matches) {
      if (profile.id !== me && selected.size + 1 < MAX_GROUP_MEMBERS) selected.set(profile.id, profile);
    }
    selectedUI();
    contactUI();
    notice(`${matches.length} Smart Chat contacts matched.`);
  } catch (error) {
    notice(error.message || "Could not import phone contacts.", true);
  } finally {
    button.disabled = false;
    button.textContent = "Import phone contacts";
  }
});

$("#group-photo").addEventListener("change", event => {
  if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
  photoPreviewUrl = null;
  photo = event.target.files?.[0] || null;
  const host = $("#group-photo-preview");
  host.replaceChildren();
  if (!photo) return;
  if (!photo.type.startsWith("image/") || photo.size > 5 * 1024 * 1024) {
    photo = null;
    event.target.value = "";
    notice("Choose an image smaller than 5 MB.", true);
    return;
  }
  photoPreviewUrl = URL.createObjectURL(photo);
  const image = document.createElement("img");
  image.src = photoPreviewUrl;
  image.alt = "Group photo preview";
  host.append(image);
  notice("");
});

$("#group-next-1").addEventListener("click", () => {
  if (!selected.size) return notice("Choose at least one participant.", true);
  step(2);
});
$("#group-back-2").addEventListener("click", () => step(1));
$("#group-next-2").addEventListener("click", () => {
  const name = $("#group-name").value.trim();
  if (name.length < 2 || name.length > 70) {
    notice("Enter a group name between 2 and 70 characters.", true);
    $("#group-name").focus();
    return;
  }
  if ($("#group-description").value.trim().length > 500) {
    notice("Group description must be 500 characters or fewer.", true);
    $("#group-description").focus();
    return;
  }
  step(3);
});
$("#group-back-3").addEventListener("click", () => step(2));

async function loadGroups() {
  const membership = await sb.from("conversation_members")
    .select("conversation_id")
    .eq("user_id", me);
  if (membership.error) throw membership.error;
  const ids = [...new Set((membership.data || []).map(row => row.conversation_id))];
  if (!ids.length) {
    $("#group-count").textContent = "0";
    $("#groups").innerHTML = '<p class="hint">No groups yet. Create your first group above.</p>';
    return;
  }
  const result = await sb.from("conversations")
    .select("id,title,photo_url,last_message_at")
    .eq("type", "group")
    .in("id", ids)
    .order("last_message_at", { ascending: false, nullsFirst: false });
  if (result.error) throw result.error;
  const groups = result.data || [];
  $("#group-count").textContent = String(groups.length);
  const rows = await Promise.all(groups.map(async group => {
    let avatar = "";
    if (group.photo_url) {
      const signed = await sb.storage.from("chat-media").createSignedUrl(group.photo_url, 3600);
      if (signed.error) console.warn("Group avatar unavailable:", signed.error.message);
      else avatar = signed.data.signedUrl;
    }
    return `<a class="groups-row" href="./chat.html?id=${encodeURIComponent(group.id)}">
      <span class="groups-avatar">${avatar ? `<img src="${esc(avatar)}" alt="">` : "👥"}</span>
      <span class="groups-row-main"><strong>${esc(group.title || "Group")}</strong><small>Open group chat</small></span>
    </a>`;
  }));
  $("#groups").innerHTML = rows.join("") || '<p class="hint">No groups yet.</p>';
}

async function applyGlobalDisappearingDefault(conversationId){try{let settings={};const{data:row,error}=await sb.from("user_chat_settings").select("settings").eq("user_id",me).maybeSingle();if(!error&&row?.settings)settings=row.settings;else{try{settings=JSON.parse(localStorage.getItem("smartchat.chat-settings.v1")||"{}");}catch{settings={};}}const seconds=Number(settings.disappearing?.globalSeconds||0);if(seconds>0){const{error:saveError}=await sb.from("conversation_disappearing_settings").upsert({conversation_id:conversationId,duration_seconds:seconds,updated_by:me},{onConflict:"conversation_id"});if(saveError)console.warn("Could not apply global disappearing-message default:",saveError.message);}}catch(error){console.warn("Could not read global disappearing-message default:",error.message);}}

$("#create-group").addEventListener("click", async () => {
  const button = $("#create-group");
  const title = $("#group-name").value.trim();
  const description = $("#group-description").value.trim();
  if (title.length < 2 || title.length > 70) {
    notice("Group name must contain 2 to 70 characters.", true);
    step(2);
    return;
  }
  if (!selected.size || selected.size + 1 > MAX_GROUP_MEMBERS) {
    notice("Choose between 1 and 1,023 other participants.", true);
    step(1);
    return;
  }

  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  button.textContent = "Creating group…";
  notice("");
  const groupId = crypto.randomUUID();
  let uploadedPath = null;
  try {
    if (photo) {
      const extension = (photo.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "jpg";
      uploadedPath = `${me}/groups/${groupId}/avatar.${extension}`;
      const upload = await sb.storage.from("chat-media").upload(uploadedPath, photo, {
        contentType: photo.type,
        cacheControl: "3600",
        upsert: false
      });
      if (upload.error) throw new Error(`Group photo upload failed: ${upload.error.message}`);
    }

    const result = await sb.rpc("create_smartchat_group_complete", {
      p_group_id: groupId,
      p_title: title,
      p_description: description,
      p_photo_path: uploadedPath,
      p_participant_ids: [...selected.keys()],
      p_visibility: $("#group-visibility").value,
      p_join_policy: $("#group-join").value,
      p_history_visibility: $("#group-history").value,
      p_message_policy: $("#group-messages").value,
      p_info_edit_policy: $("#group-info-edit").value,
      p_roster_visibility: $("#group-roster").value,
      p_encryption_mode: "server",
      p_call_initiation: $("#group-call-init").value,
      p_call_mode: $("#group-call-mode").value,
      p_recording_policy: $("#group-recording").value
    });
    if (result.error) throw result.error;
    const createdId = Array.isArray(result.data) ? result.data[0] : result.data;
    if (createdId !== groupId) throw new Error("The server did not confirm the expected group ID.");
    await applyGlobalDisappearingDefault(groupId);
    location.href = `./chat.html?id=${encodeURIComponent(groupId)}`;
  } catch (error) {
    if (uploadedPath) {
      const cleanup = await sb.storage.from("chat-media").remove([uploadedPath]);
      if (cleanup.error) console.warn("Could not clean up unused group photo:", cleanup.error.message);
    }
    console.error("Group creation failed:", error);
    notice(error.message || "Unable to create group. Please try again.", true);
    button.disabled = false;
    button.removeAttribute("aria-busy");
    button.textContent = "Create group";
  }
});

try {
  const batchSize = 500;
  let offset = 0;
  contacts = [];
  while (true) {
    const result = await sb.from("public_profiles")
      .select("id,username,display_name")
      .neq("id", me)
      .order("display_name")
      .range(offset, offset + batchSize - 1);
    if (result.error) throw result.error;
    contacts.push(...(result.data || []));
    if (!result.data || result.data.length < batchSize) break;
    offset += batchSize;
  }
  contactUI();
  selectedUI();
  await loadGroups();
} catch (error) {
  console.error("Group data loading failed:", error);
  notice(error.message || "Unable to load group data.", true);
  $("#contact-results").textContent = "Contacts could not be loaded. Check profile visibility and try again.";
}
