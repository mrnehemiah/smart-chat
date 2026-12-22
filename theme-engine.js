const THEME_KEY = "smartchat_theme_v2";
const VALID_THEMES = ["mint-glass", "obsidian-oled", "paper-editorial", "aurora-bento"];

export function setSmartChatTheme(themeName, { compact = false } = {}) {
  const chosen = VALID_THEMES.includes(themeName) ? themeName : "mint-glass";
  const root = document.documentElement;
  root.dataset.scTheme = chosen;
  root.dataset.scDensity = compact ? "compact" : "comfortable";

  if (compact) {
    root.style.setProperty("--sc-density-pad", "0.75rem");
  } else {
    root.style.removeProperty("--sc-density-pad");
  }

  try {
    localStorage.setItem(THEME_KEY, JSON.stringify({ theme: chosen, compact }));
  } catch {}
}

export function initSmartChatTheme() {
  try {
    const saved = JSON.parse(localStorage.getItem(THEME_KEY) || "null");
    if (saved?.theme) {
      setSmartChatTheme(saved.theme, { compact: Boolean(saved.compact) });
      return saved;
    }
  } catch {}
  setSmartChatTheme("mint-glass");
  return { theme: "mint-glass", compact: false };
}

initSmartChatTheme();
