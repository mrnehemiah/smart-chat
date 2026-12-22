const STORAGE_KEY = "smartchat_profile_privacy_v1";

export const DEFAULT_PRIVACY_POLICY = Object.freeze({
  preset: "contacts", // "public" | "contacts" | "private"
  phone: "nobody",    // "public" | "contacts" | "nobody"
  email: "nobody",    // "public" | "contacts" | "nobody"
  activity: "contacts",
  joined: "contacts",
  media: "contacts",
  messages: "contacts",
  calls: "contacts",
});

export function loadPrivacyPolicy() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PRIVACY_POLICY };
    return { ...DEFAULT_PRIVACY_POLICY, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_PRIVACY_POLICY };
  }
}

export function savePrivacyPolicy(policy) {
  const merged = { ...DEFAULT_PRIVACY_POLICY, ...policy };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  return merged;
}

export function canViewerSee(rule, { isContact = false } = {}) {
  if (rule === "public") return true;
  if (rule === "contacts") return Boolean(isContact);
  return false;
}

export function applyPrivacyToProfile({
  mainEl = document.querySelector("main.premium-profile"),
  isOwner = true,
  previewPublic = false,
  isContact = false,
  policy = loadPrivacyPolicy(),
} = {}) {
  if (!mainEl) return;

  const effectiveOwner = Boolean(isOwner) && !Boolean(previewPublic);
  mainEl.dataset.viewMode = effectiveOwner ? "owner" : "public";

  // 1. Vitendo vya mmiliki pekee
  mainEl.querySelectorAll("[data-owner-only]").forEach((el) => {
    el.hidden = !effectiveOwner;
  });

  // 2. Vitendo vya wageni (Message / Voice / Video)
  const publicActions = document.getElementById("public-profile-actions");
  if (publicActions) {
    publicActions.hidden = effectiveOwner;
    const msgBtn = publicActions.querySelector('[data-public-chat="message"]');
    const voiceBtn = publicActions.querySelector('[data-public-chat="voice"]');
    const videoBtn = publicActions.querySelector('[data-public-chat="video"]');
    const allowMsg = effectiveOwner || canViewerSee(policy.messages, { isContact });
    const allowCall = effectiveOwner || canViewerSee(policy.calls, { isContact });
    if (msgBtn) msgBtn.disabled = !allowMsg;
    if (voiceBtn) voiceBtn.disabled = !allowCall;
    if (videoBtn) videoBtn.disabled = !allowCall;
  }

  // 3. Banner ya Preview
  const banner = document.getElementById("preview-banner");
  if (banner) {
    banner.hidden = !(isOwner && previewPublic);
  }

  // 4. Sehemu zenye sera (fail-closed kwa wageni)
  mainEl.querySelectorAll("[data-privacy-field]").forEach((el) => {
    const field = el.dataset.privacyField;
    if (effectiveOwner) {
      el.hidden = false;
      return;
    }
    const rule = policy[field] ?? "nobody";
    el.hidden = !canViewerSee(rule, { isContact });
  });

  // 5. Ujumbe wa media ikifichwa
  const mediaCard = mainEl.querySelector(".profile-media-card");
  const mediaEmpty = document.getElementById("profile-media-empty");
  if (mediaCard && mediaEmpty && !effectiveOwner && mediaCard.hidden) {
    mediaEmpty.textContent = "Mtumiaji ameficha media zake.";
    mediaEmpty.hidden = false;
  }
}

export function openPrivacySheet(currentPolicy, onSave, onPreviewPublic) {
  const backdrop = document.getElementById("profile-sheet");
  const titleEl = document.getElementById("sheet-title");
  const contentEl = document.getElementById("sheet-content");
  if (!backdrop || !titleEl || !contentEl) return;

  const draft = { ...DEFAULT_PRIVACY_POLICY, ...currentPolicy };
  titleEl.textContent = "Mipangilio ya Faragha";

  const fields = [
    ["phone", "Namba ya simu"],
    ["email", "Barua pepe"],
    ["activity", "Activity status"],
    ["joined", "Tarehe ya kujiunga"],
    ["media", "Media, links & documents"],
    ["messages", "Nani anaweza kutuma ujumbe"],
    ["calls", "Simu za sauti na video"],
  ];

  contentEl.innerHTML = `
    <form id="privacy-form" class="privacy-sheet-form">
      <div class="privacy-presets">
        <button type="button" data-preset="public">Umma</button>
        <button type="button" data-preset="contacts">Wasiliani</button>
        <button type="button" data-preset="private">Binafsi</button>
      </div>
      ${fields.map(([key, label]) => `
        <label class="privacy-row">
          <span>${label}</span>
          <select name="${key}">
            <option value="public" ${draft[key] === "public" ? "selected" : ""}>Wote</option>
            <option value="contacts" ${draft[key] === "contacts" ? "selected" : ""}>Wasiliani</option>
            <option value="nobody" ${draft[key] === "nobody" ? "selected" : ""}>Hakuna</option>
          </select>
        </label>
      `).join("")}
      <div class="privacy-actions">
        <button type="button" id="preview-public-btn">Preview as public</button>
        <button type="submit" class="primary">Hifadhi</button>
      </div>
    </form>
  `;

  const form = contentEl.querySelector("#privacy-form");
  form.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = btn.dataset.preset;
      const presetMap =
        p === "public"
          ? { phone: "contacts", email: "nobody", activity: "public", joined: "public", media: "public", messages: "public", calls: "contacts" }
          : p === "contacts"
            ? { phone: "contacts", email: "nobody", activity: "contacts", joined: "contacts", media: "contacts", messages: "contacts", calls: "contacts" }
            : { phone: "nobody", email: "nobody", activity: "nobody", joined: "nobody", media: "nobody", messages: "contacts", calls: "nobody" };
      Object.entries(presetMap).forEach(([k, v]) => {
        if (form.elements[k]) form.elements[k].value = v;
      });
    });
  });

  form.querySelector("#preview-public-btn")?.addEventListener("click", () => {
    const fd = new FormData(form);
    const next = savePrivacyPolicy({ ...draft, ...Object.fromEntries(fd.entries()) });
    onSave?.(next);
    backdrop.classList.add("hidden");
    onPreviewPublic?.(next);
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const next = savePrivacyPolicy({ ...draft, ...Object.fromEntries(fd.entries()) });
    onSave?.(next);
    backdrop.classList.add("hidden");
  });

  backdrop.classList.remove("hidden");
}

// Uunganisho wa awali wa matukio ya ukurasa
let isPreviewingPublic = false;
let currentPolicy = loadPrivacyPolicy();
applyPrivacyToProfile({ isOwner: true, previewPublic: isPreviewingPublic, policy: currentPolicy });

document.getElementById("exit-preview-btn")?.addEventListener("click", () => {
  isPreviewingPublic = false;
  applyPrivacyToProfile({ isOwner: true, previewPublic: false, policy: currentPolicy });
});

const openPrivacy = () => openPrivacySheet(
  currentPolicy,
  (next) => {
    currentPolicy = next;
    applyPrivacyToProfile({ isOwner: true, previewPublic: isPreviewingPublic, policy: currentPolicy });
  },
  (next) => {
    currentPolicy = next;
    isPreviewingPublic = true;
    applyPrivacyToProfile({ isOwner: true, previewPublic: true, isContact: false, policy: currentPolicy });
  }
);

document.getElementById("privacy-action")?.addEventListener("click", openPrivacy);
document.querySelector('[data-action="privacy"]')?.addEventListener("click", openPrivacy);
