import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const SUPABASE_URL = "https://sbgppsuvajxvphuuzgbh.supabase.co";
const SUPABASE_KEY = "sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy";
const FUNCTION_URL = SUPABASE_URL + "/functions/v1/linked-device-pair";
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
const $ = selector => document.querySelector(selector);
let session = null;
let scannerControls = null;
let pairTimer = null;
let pairDeadline = 0;
let toastTimer = null;
let pairingSecretHash = sessionStorage.getItem("smartchat-pairing-secret-hash") || null;
function newPairingSecretHash() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

function toast(message) {
  const el = $("#ld-toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
}
function setError(message = "") { $("#link-error").textContent = message; }
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
}
async function callPair(payload, token = session?.access_token) {
  const response = await fetch(FUNCTION_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": SUPABASE_KEY,
      "Authorization": "Bearer " + (token || SUPABASE_KEY)
    },
    body: JSON.stringify(payload)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || result.message || "Linked device request failed.");
  return result;
}
function deviceInfo() {
  const ua = navigator.userAgent || "";
  const platform = navigator.userAgentData?.platform || navigator.platform || "Unknown platform";
  const isTablet = /iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const isMobile = /Android|iPhone|Mobile/i.test(ua) && !isTablet;
  const deviceType = isTablet ? "Tablet" : "Desktop";
  let browser = "Web browser";
  if (/Edg\//.test(ua)) browser = "Edge";
  else if (/Firefox\//.test(ua)) browser = "Firefox";
  else if (/Chrome\//.test(ua) && !/Edg\//.test(ua)) browser = "Chrome";
  else if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) browser = "Safari";
  const platformName = /Windows/i.test(platform) ? "Windows" : /Mac/i.test(platform) ? "macOS" : /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iOS" : /Linux/i.test(platform) ? "Linux" : platform;
  const name = deviceType === "Tablet" ? (/iPad/i.test(ua) ? "iPad" : "Android Tablet") : (browser + " on " + platformName);
  return { device_name: name, device_type: deviceType, browser, platform: platformName, is_mobile: isMobile };
}
async function fingerprintHash() {
  let fingerprint = localStorage.getItem("smartchat-linked-device-id");
  if (!fingerprint) {
    fingerprint = crypto.randomUUID();
    sessionStorage.removeItem("smartchat-pairing-secret-hash");
        pairingSecretHash = null;
        localStorage.setItem("smartchat-linked-device-id", fingerprint);
  }
  const bytes = new TextEncoder().encode(fingerprint);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
function deviceIcon(type) {
  if (type === "Tablet") return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M10 18.5h4"/></svg>';
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="3" width="19" height="13" rx="2"/><path d="M8 21h8m-4-5v5"/></svg>';
}
function relativeTime(value) {
  const date = new Date(value);
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return Math.floor(seconds / 60) + " min ago";
  if (seconds < 86400) return Math.floor(seconds / 3600) + " hr ago";
  return date.toLocaleString();
}
async function loadDevices() {
  const host = $("#devices-list");
  host.innerHTML = '<div class="ld-loading"><span></span>Loading linked devices…</div>';
  try {
    const result = await callPair({ action: "list" });
    const devices = result.devices || [];
    const active = devices.filter(device => !device.revoked_at);
    host.innerHTML = active.map(device => {
      const online = Date.now() - new Date(device.last_seen_at).getTime() < 5 * 60 * 1000;
      const title = device.device_name || device.device_type || "Linked device";
      const detail = [device.browser, device.platform].filter(Boolean).join(" · ");
      return '<article class="ld-device-card" data-device="' + escapeHtml(device.id) + '">' +
        '<span class="ld-device-icon">' + deviceIcon(device.device_type) + '</span>' +
        '<span class="ld-device-info"><strong>' + escapeHtml(title) + '</strong>' +
        '<small>' + escapeHtml(detail || device.device_type || "Linked device") + '</small>' +
        '<small>Linked ' + escapeHtml(new Date(device.created_at).toLocaleDateString()) + ' · Last active ' + escapeHtml(relativeTime(device.last_seen_at)) + '</small>' +
        '<span class="ld-device-status ' + (online ? "online" : "") + '">' + (online ? "Online" : "Offline") + '</span></span>' +
        '<span class="ld-device-actions"><button class="ld-device-details" type="button" data-details="' + escapeHtml(device.id) + '">Details</button><button class="ld-device-logout" type="button" data-revoke="' + escapeHtml(device.id) + '">Log out</button></span></article>';
    }).join("") || '<div class="ld-empty"><svg viewBox="0 0 24 24"><rect x="2.5" y="4" width="14" height="12" rx="2"/><path d="M7 20h6m-3-4v4m9-12h2v12h-7v-2"/></svg>No linked devices yet.<br>Choose Link a Device to connect a desktop, browser or tablet.</div>';
    $("#logout-all").hidden = active.length === 0;
    $("#link-device").disabled = active.length >= 5;
    $("#link-device").textContent = active.length >= 5 ? "5 devices linked" : "Link a Device";
  } catch (error) {
    host.innerHTML = '<p class="ld-empty">' + escapeHtml(error.message) + '</p>';
  }
}
async function openDeviceDetails(id) {
  const host = $("#device-details-content");
  $("#device-details-modal").hidden = false;
  host.innerHTML = '<div class="ld-loading"><span></span>Loading device details…</div>';
  try {
    const result = await callPair({ action: "details", device_id: id });
    const device = result.device;
    const events = result.events || [];
    const title = device.device_name || device.device_type || "Linked device";
    const keyStatus = device.e2ee_fingerprint
      ? '<span class="ld-detail-pill good">Key registered</span><code>' + escapeHtml(device.e2ee_fingerprint) + '</code>'
      : '<span class="ld-detail-pill neutral">No device key registered</span>';
    host.innerHTML = '<div class="ld-detail-heading"><span class="ld-device-icon">' + deviceIcon(device.device_type) + '</span><div><span class="ld-detail-kicker">DEVICE DETAILS</span><h2 id="device-details-title">' + escapeHtml(title) + '</h2><p>' + escapeHtml([device.device_type, device.browser, device.platform].filter(Boolean).join(" · ")) + '</p></div></div>' +
      '<form id="rename-device-form" class="ld-rename-form"><label for="device-name-input">Device name</label><div><input id="device-name-input" maxlength="40" minlength="2" value="' + escapeHtml(title) + '" required><button class="ld-primary" type="submit">Save</button></div></form>' +
      '<div class="ld-detail-grid">' +
      '<div><span>Connection</span><strong class="' + (Date.now() - new Date(device.last_seen_at).getTime() < 300000 ? "ld-online-text" : "") + '">' + (Date.now() - new Date(device.last_seen_at).getTime() < 300000 ? "Online" : "Offline") + '</strong></div>' +
      '<div><span>Session</span><strong>Active</strong></div>' +
      '<div><span>Linked on</span><strong>' + escapeHtml(new Date(device.created_at).toLocaleString()) + '</strong></div>' +
      '<div><span>Last active</span><strong>' + escapeHtml(new Date(device.last_seen_at).toLocaleString()) + '</strong></div>' +
      '<div class="wide"><span>Device ID</span><code>' + escapeHtml(device.id) + '</code></div>' +
      '<div class="wide"><span>Encryption identity</span>' + keyStatus + '</div></div>' +
      '<section class="ld-activity"><h3>Security activity</h3>' +
      (events.length ? events.map(item => '<div class="ld-activity-item"><span class="ld-activity-dot"></span><div><strong>' + escapeHtml(item.summary || item.event_type) + '</strong><small>' + escapeHtml(new Date(item.created_at).toLocaleString()) + '</small></div></div>').join("") : '<p class="ld-activity-empty">No recorded security events for this device yet. New device-management actions will appear here.</p>') +
      '</section><p class="ld-detail-footnote">Location and network address are not collected on this screen.</p>';
    $("#rename-device-form").addEventListener("submit", async event => {
      event.preventDefault();
      const input = $("#device-name-input");
      const name = input.value.trim();
      if (name.length < 2 || name.length > 40) { toast("Device name must be 2–40 characters."); return; }
      const button = $("#rename-device-form button");
      button.disabled = true;
      try {
        await callPair({ action: "rename", device_id: id, device_name: name });
        toast("Device name updated.");
        await loadDevices();
        await openDeviceDetails(id);
      } catch (error) { toast(error.message); button.disabled = false; }
    });
  } catch (error) {
    host.innerHTML = '<p class="ld-empty">' + escapeHtml(error.message) + '</p>';
  }
}
async function revokeDevice(id) {
  if (!confirm("Log out this linked device? It will be marked as removed from your account.")) return;
  try {
    await callPair({ action: "revoke", device_id: id });
    toast("Device removed from your linked devices.");
    await loadDevices();
  } catch (error) { toast(error.message); }
}
async function revokeAll() {
  if (!confirm("Log out all linked devices? This will remove all five linked-device registrations.")) return;
  try {
    await callPair({ action: "revoke_all" });
    toast("All linked devices have been removed.");
    await loadDevices();
  } catch (error) { toast(error.message); }
}
function openModal() { setError(); $("#link-modal").hidden = false; $("#code-entry").hidden = true; $("#scanner-wrap").hidden = true; $("#manual-code").value = ""; }
function closeModal() { stopScanner(); $("#link-modal").hidden = true; }
function parsePairCode(raw) {
  const value = String(raw || "").trim();
  try {
    const parsed = JSON.parse(value);
    if (parsed?.pair_id && parsed?.code) return { pair_id: parsed.pair_id, code: String(parsed.code) };
  } catch {}
  try {
    const url = new URL(value);
    const code = url.searchParams.get("code");
    if (code) return { pair_id: url.searchParams.get("pair_id") || undefined, code };
  } catch {}
  const code = value.replace(/\D/g, "");
  if (code.length === 6) return { code };
  throw new Error("This QR code or linking code is not valid.");
}
async function approveCode(raw) {
  const parsed = parsePairCode(raw);
  if (!session) throw new Error("Sign in on your phone before linking a device.");
  const result = await callPair({ action: "approve", code: parsed.code, pair_id: parsed.pair_id || null });
  closeModal();
  toast("Device linked successfully: " + (result.device_name || "New device"));
  await loadDevices();
}
async function startScanner() {
  setError();
  $("#scanner-wrap").hidden = false;
  $("#code-entry").hidden = true;
  $("#scanner-message").textContent = "Camera access is used only to scan the one-time linking QR code.";
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera scanning is not available in this browser. Enter the linking code instead.");
    const { BrowserQRCodeReader } = await import("https://esm.sh/@zxing/browser@0.1.5");
    const reader = new BrowserQRCodeReader();
    scannerControls = await reader.decodeFromVideoDevice(undefined, $("#qr-video"), async (result, error) => {
      if (!result) return;
      try {
        $("#scanner-message").textContent = "QR code detected. Verifying device…";
        await approveCode(result.getText());
      } catch (err) { setError(err.message); }
    });
  } catch (error) {
    setError(error.message || "Could not open the camera.");
    $("#scanner-wrap").hidden = true;
    $("#code-entry").hidden = false;
  }
}
function stopScanner() {
  if (scannerControls) { scannerControls.stop(); scannerControls = null; }
  const video = $("#qr-video");
  if (video?.srcObject) video.srcObject.getTracks().forEach(track => track.stop());
  if (video) video.srcObject = null;
}
async function startSecondaryPairing() {
  const info = deviceInfo();
  const fingerprint = await fingerprintHash();
  pairingSecretHash = newPairingSecretHash();
  sessionStorage.setItem("smartchat-pairing-secret-hash", pairingSecretHash);
  const started = await callPair({ action: "start", ...info, device_fingerprint_hash: fingerprint, pairing_secret_hash: pairingSecretHash });
  $("#secondary-pair").hidden = false;
  $("#link-modal").hidden = true;
  $("#pair-code").textContent = started.code.replace(/(\d{3})(\d{3})/, "$1 $2");
  const qr = JSON.stringify({ pair_id: started.pair_id, code: started.code });
  const QRCode = await import("https://esm.sh/qrcode@1.5.4");
  await QRCode.toCanvas($("#pair-qr"), qr, { width: 240, margin: 1, color: { dark: "#17382e", light: "#ffffff" } });
  pairDeadline = Date.now() + 60000;
  $("#pair-status").textContent = "Waiting for your phone to scan the code…";
  pairTimer = setInterval(async () => {
    const remaining = Math.max(0, Math.ceil((pairDeadline - Date.now()) / 1000));
    $("#pair-countdown").textContent = remaining ? "Expires in " + remaining + " seconds" : "Code expired";
    if (!remaining) {
      clearInterval(pairTimer);
      $("#pair-status").textContent = "This code has expired. Refresh the page to create a new one.";
      return;
    }
    try {
      const state = await callPair({ action: "poll", pair_id: started.pair_id, code: started.code, pairing_secret_hash: pairingSecretHash });
      if (state.status === "approved") {
        clearInterval(pairTimer);
        $("#pair-status").textContent = "Approved. Securing your linked session…";
        const completed = await callPair({ action: "complete", pair_id: started.pair_id, code: started.code, pairing_secret_hash: pairingSecretHash });
        const { error } = await sb.auth.setSession({ access_token: completed.access_token, refresh_token: completed.refresh_token });
        if (error) throw error;
        localStorage.setItem("smartchat-linked-device-id", fingerprint);
        if (completed.device_id) localStorage.setItem("smartchat-linked-device-record-id", completed.device_id);
        $("#pair-status").textContent = "Device connected. Opening Smart Chat…";
        location.replace("./home.html");
      } else if (state.status === "expired" || state.status === "cancelled") {
        clearInterval(pairTimer);
        $("#pair-status").textContent = "This linking request is no longer active. Refresh to try again.";
      }
    } catch (error) {
      clearInterval(pairTimer);
      $("#pair-status").textContent = error.message || "Could not complete device linking.";
    }
  }, 1400);
}
async function init() {
  const { data, error } = await sb.auth.getSession();
  if (error) throw error;
  session = data.session;
  if (!session) {
    try { await startSecondaryPairing(); }
    catch (error) {
      $("#secondary-pair").hidden = false;
      $("#pair-status").textContent = error.message + " Check that the linked-device pairing service has been deployed.";
    }
    return;
  }
  await loadDevices();
}
$("#link-device").addEventListener("click", openModal);
$("#close-link-modal").addEventListener("click", closeModal);
$("#link-modal").addEventListener("click", event => { if (event.target === $("#link-modal")) closeModal(); });
$("#scan-qr").addEventListener("click", startScanner);
$("#stop-scanner").addEventListener("click", stopScanner);
$("#show-code-entry").addEventListener("click", () => { stopScanner(); $("#scanner-wrap").hidden = true; $("#code-entry").hidden = false; $("#manual-code").focus(); });
$("#submit-code").addEventListener("click", async () => {
  try { await approveCode($("#manual-code").value); }
  catch (error) { setError(error.message); }
});
$("#manual-code").addEventListener("input", () => { $("#manual-code").value = $("#manual-code").value.replace(/\D/g, "").slice(0, 6); });
$("#refresh-devices").addEventListener("click", loadDevices);
$("#logout-all").addEventListener("click", revokeAll);
$("#devices-list").addEventListener("click", event => {
  const details = event.target.closest("[data-details]");
  if (details) { openDeviceDetails(details.dataset.details); return; }
  const button = event.target.closest("[data-revoke]");
  if (button) revokeDevice(button.dataset.revoke);
});
$("#close-device-details").addEventListener("click", () => { $("#device-details-modal").hidden = true; });
$("#device-details-modal").addEventListener("click", event => {
  if (event.target === $("#device-details-modal")) $("#device-details-modal").hidden = true;
});
$("#cancel-pair").addEventListener("click", () => { clearInterval(pairTimer); location.replace("./index.html"); });
window.addEventListener("pagehide", stopScanner);
init().catch(error => { $("#devices-list").innerHTML = '<p class="ld-empty">' + escapeHtml(error.message) + '</p>'; });
