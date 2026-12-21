import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const supabaseUrl = "https://sbgppsuvajxvphuuzgbh.supabase.co";
const supabaseKey = "sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy";
const db = createClient(supabaseUrl, supabaseKey);
const byId = (id) => document.getElementById(id);
const status = byId("avatar-message");
const state = { style: "3d", hair: "short", eyes: "normal", outfit: "casual", skin: "#9b6046", clothes: "#087f68" };
let currentUser = null;
let savedPath = null;

function say(message) { if (status) status.textContent = message; }
function drawAvatar() {
  const hair = state.hair === "long"
    ? "<path d='M42 82Q30 35 57 25Q94 8 114 39L119 112H42Z' fill='#241b1a'/>"
    : state.hair === "curly"
      ? "<path d='M40 72Q27 35 50 31Q46 12 68 23Q85 5 99 24Q124 15 120 47L115 75Z' fill='#241b1a'/>"
      : state.hair === "covered"
        ? "<path d='M34 79Q30 25 80 18Q132 24 126 79L115 117H45Z' fill='#263b39'/>"
        : "<path d='M42 72Q34 30 61 24Q91 12 111 34Q124 48 116 73L105 57Q78 67 49 56Z' fill='#241b1a'/>";
  const eyes = state.eyes === "smile"
    ? "M57 78Q64 85 71 78M89 78Q96 85 103 78"
    : "M60 78L60 79M100 78L100 79";
  const clothes = state.outfit === "formal"
    ? "<path d='M42 158Q45 125 63 122L80 135L97 122Q116 126 120 158Z' fill='" + state.clothes + "'/><path d='M68 125L80 139L92 125L86 158H74Z' fill='#fff'/>"
    : "<path d='M42 158Q44 126 63 122L80 134L97 122Q116 126 120 158Z' fill='" + state.clothes + "'/>";
  const svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 170'><defs><linearGradient id='bg' x2='1' y2='1'><stop stop-color='#eafff2'/><stop offset='1' stop-color='#bdebd3'/></linearGradient></defs><circle cx='80' cy='80' r='79' fill='url(#bg)'/>" + clothes + "<rect x='70' y='108' width='20' height='24' rx='9' fill='" + state.skin + "'/><ellipse cx='80' cy='76' rx='38' ry='46' fill='" + state.skin + "'/>" + hair + "<path d='" + eyes + "' fill='none' stroke='#241b1a' stroke-width='3' stroke-linecap='round'/><path d='M70 100Q80 108 91 100' fill='none' stroke='#713d35' stroke-width='3' stroke-linecap='round'/></svg>";
  byId("avatar-preview").innerHTML = svg;
}
function selectColor(container, key, value) {
  state[key] = value;
  document.querySelectorAll(container + " .avatar-color").forEach((button) => {
    const attr = key === "skin" ? "skin" : "outfit";
    button.setAttribute("aria-pressed", button.dataset[attr] === value ? "true" : "false");
  });
  drawAvatar();
}

["style", "hair", "eyes", "outfit"].forEach((key) => {
  const control = byId("avatar-" + key);
  if (control) control.addEventListener("change", () => { state[key] = control.value; drawAvatar(); });
});
byId("skin-colors").addEventListener("click", (event) => {
  const button = event.target.closest("[data-skin]");
  if (button) selectColor("#skin-colors", "skin", button.dataset.skin);
});
byId("outfit-colors").addEventListener("click", (event) => {
  const button = event.target.closest("[data-outfit]");
  if (button) selectColor("#outfit-colors", "clothes", button.dataset.outfit);
});
byId("avatar-reset").addEventListener("click", () => {
  Object.assign(state, { style: "3d", hair: "short", eyes: "normal", outfit: "casual", skin: "#9b6046", clothes: "#087f68" });
  ["style", "hair", "eyes", "outfit"].forEach((key) => { byId("avatar-" + key).value = state[key]; });
  selectColor("#skin-colors", "skin", state.skin);
  selectColor("#outfit-colors", "clothes", state.clothes);
  say("Muonekano umerejeshwa.");
});

async function initialize() {
  try {
    const { data: { session }, error } = await db.auth.getSession();
    if (error) throw error;
    if (!session) {
      say("Ingia kwenye akaunti yako ili kuhifadhi Avatar.");
      return;
    }
    currentUser = session.user;
    const { data, error: profileError } = await db.from("profiles")
      .select("id,display_name,avatar_path")
      .eq("id", currentUser.id).maybeSingle();
    if (profileError) throw profileError;
    if (!data) throw new Error("Wasifu haupatikani.");
    savedPath = data.avatar_path || null;
    byId("avatar-display-name").textContent = (data.display_name || "My Avatar") + "'s Avatar";
    if (savedPath) say("Avatar ya akaunti imepatikana. Unaweza kuibadilisha.");
  } catch (error) {
    say("Avatar iko tayari; ingia tena au jaribu kuhifadhi baadaye. " + error.message);
  }
}
byId("avatar-save").addEventListener("click", async () => {
  if (!currentUser) { say("Ingia kwenye akaunti kwanza ili kuhifadhi Avatar."); return; }
  const button = byId("avatar-save");
  button.disabled = true;
  button.textContent = "Inahifadhi…";
  try {
    const blob = new Blob([drawAvatarSource()], { type: "image/svg+xml" });
    const path = currentUser.id + "/profile/avatar-" + Date.now() + ".svg";
    const { error: uploadError } = await db.storage.from("chat-media").upload(path, blob, { contentType: "image/svg+xml", upsert: true });
    if (uploadError) throw uploadError;
    const { error: updateError } = await db.from("profiles").update({ avatar_path: path, avatar_url: null }).eq("id", currentUser.id);
    if (updateError) throw updateError;
    savedPath = path;
    say("Avatar imehifadhiwa kwenye akaunti yako.");
  } catch (error) {
    say("Imeshindikana kuhifadhi Avatar: " + error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Hifadhi Avatar";
  }
});
function drawAvatarSource() {
  const preview = byId("avatar-preview").querySelector("svg");
  return preview ? preview.outerHTML : "";
}
byId("avatar-use-profile").addEventListener("click", async () => {
  if (!currentUser) { say("Ingia kwenye akaunti kwanza."); return; }
  if (!savedPath) { say("Hifadhi Avatar kwanza."); return; }
  try {
    const { error } = await db.from("profiles").update({ avatar_path: savedPath, avatar_url: null }).eq("id", currentUser.id);
    if (error) throw error;
    say("Avatar imewekwa kama Profile Picture.");
  } catch (error) {
    say("Imeshindikana kuweka Profile Picture: " + error.message);
  }
});
byId("avatar-open-profile").addEventListener("click", () => { window.location.href = "./profile.html"; });
drawAvatar();
initialize();
