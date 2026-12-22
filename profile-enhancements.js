import QRCode from "https://esm.sh/qrcode@1.5.4";

const $ = (selector) => document.querySelector(selector);
const sheet = $("#profile-sheet");
const notice = $("#notice");
const sessionResult = await (await import("https://esm.sh/@supabase/supabase-js@2.49.1")).createClient(
  "https://sbgppsuvajxvphuuzgbh.supabase.co",
  "sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy",
  { auth: { persistSession: true, autoRefreshToken: true } }
).auth.getSession();

const user = sessionResult.data?.session?.user;
if (user) {
  const ownerId = new URLSearchParams(location.search).get("user") || user.id;
  const isOwner = ownerId === user.id;
  const { data: profile, error } = await (await import("https://esm.sh/@supabase/supabase-js@2.49.1")).createClient(
    "https://sbgppsuvajxvphuuzgbh.supabase.co",
    "sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy",
    { auth: { persistSession: true, autoRefreshToken: true } }
  ).from(isOwner ? "profiles" : "public_profiles").select("*").eq("id", ownerId).maybeSingle();

  if (!error && profile && isOwner) {
    const checks = [
      ["Picha ya wasifu", !!profile.avatar_path || !!profile.avatar_url],
      ["Jina la kuonyesha", !!profile.display_name?.trim()],
      ["Username", !!profile.username?.trim()],
      ["Maelezo kuhusu wewe", !!profile.about?.trim()],
      ["Picha ya jalada", !!profile.profile_background_path || !!profile.profile_background_url],
      ["Profile music", !!profile.profile_music_path]
    ];
    const completed = checks.filter(([, ok]) => ok).length;
    const percent = Math.round(completed / checks.length * 100);
    $("#profile-progress-fill").style.width = percent + "%";
    $("#profile-progress-value").textContent = percent + "%";
    $("#profile-progress-bar").setAttribute("aria-valuenow", String(percent));
    $("#profile-progress-hint").textContent = percent === 100
      ? "Hongera! Wasifu wako umekamilika."
      : "Kamilisha vipengele vilivyobaki ili kuboresha wasifu wako.";
    $("#profile-progress-checks").innerHTML = checks.map(([label, ok]) =>
      '<span class="profile-progress-check ' + (ok ? "is-done" : "") + '">' +
      (ok ? "✓" : "○") + " " + label + "</span>"
    ).join("");
  }
}

function openSheet(title, body) {
  $("#sheet-title").textContent = title;
  $("#sheet-content").innerHTML = body;
  sheet.classList.remove("hidden");
}
function showNotice(message) { if (notice) notice.textContent = message; }

document.querySelector('[data-action="qr"]')?.addEventListener("click", async () => {
  const userId = new URLSearchParams(location.search).get("user") || user?.id;
  if (!userId) return showNotice("Akaunti haijatambuliwa.");
  const url = new URL("./profile.html", location.href);
  url.searchParams.set("user", userId);
  openSheet("Profile QR Code", '<div class="profile-qr-wrap"><div id="profile-qr-image" aria-label="QR Code ya wasifu"></div><p class="profile-help">Scan QR Code hii kufungua wasifu.</p><button class="profile-save" id="profile-qr-download" type="button">Pakua QR Code</button></div>');
  try {
    const canvas = document.createElement("canvas");
    await QRCode.toCanvas(canvas, url.href, { width: 240, margin: 2, errorCorrectionLevel: "H", color: { dark: "#102b32", light: "#ffffff" } });
    $("#profile-qr-image").append(canvas);
    $("#profile-qr-download").onclick = () => {
      const link = document.createElement("a");
      link.download = "smart-chat-profile-qr.png";
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
  } catch (error) {
    $("#profile-qr-image").textContent = "QR Code haikuweza kutengenezwa. " + error.message;
  }
});

document.querySelector('[data-action="share"]')?.addEventListener("click", async () => {
  const userId = new URLSearchParams(location.search).get("user") || user?.id;
  if (!userId) return showNotice("Akaunti haijatambuliwa.");
  const url = new URL("./profile.html", location.href);
  url.searchParams.set("user", userId);
  try {
    if (navigator.share) await navigator.share({ title: "Smart Chat Profile", text: "Angalia wasifu wangu wa Smart Chat", url: url.href });
    else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url.href);
      showNotice("Kiungo cha wasifu kimenakiliwa.");
    } else showNotice("Kiungo cha wasifu: " + url.href);
  } catch (error) {
    if (error.name !== "AbortError") showNotice("Imeshindikana kushare wasifu: " + error.message);
  }
});
