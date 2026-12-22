// SmartChat authentication UI. The screen renders before the Supabase SDK is loaded.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

const SUPABASE_URL = "https://sbgppsuvajxvphuuzgbh.supabase.co";
const SUPABASE_KEY = "sb_publishable_sO82SzovYFgFIhgXajRkcA_WYdLLgXy";
const STORAGE_KEY = "sb-sbgppsuvajxvphuuzgbh-auth-token";

const $ = (s) => document.querySelector(s);

const state = {
  client: null,
  method: "email",
  otpSent: false,
  mode: "login",
  busy: false
};

const nextPath = new URLSearchParams(location.search).get("next") || "";

function afterAuth() {
  if (nextPath) {
    try {
      const target = new URL(nextPath, location.href);
      if (target.origin === location.origin && target.pathname.endsWith("/profile.html")) {
        location.replace(target.href);
        return;
      }
    } catch {
      // Fallback to home if next is malformed
    }
  }
  location.replace("./home.html");
}

const dictionaries = {
  sw: {
    tagline: "Ungana. Ongea. Shiriki.",
    welcome: "Karibu tena!",
    subtitle: "Ingia kwenye akaunti yako",
    email: "Barua pepe",
    phone: "Simu",
    emailAddress: "Barua pepe",
    password: "Nenosiri",
    remember: "Remember Me",
    forgot: "Umesahau nenosiri?",
    login: "Ingia kwenye akaunti",
    phoneNumber: "Namba ya simu (pamoja na code ya nchi)",
    otp: "Msimbo wa OTP",
    sendCode: "Tuma msimbo wa uthibitisho",
    verify: "Thibitisha na uingie",
    phoneHint: "Tutakutumia msimbo wa uthibitisho kwa SMS.",
    orContinue: "AU ENDELEA KWA",
    google: "Endelea na Google",
    noAccount: "Huna akaunti?",
    signup: "Jisajili",
    footer: "Mawasiliano, kwa urahisi."
  },
  en: {
    tagline: "Connect. Talk. Share.",
    welcome: "Welcome back!",
    subtitle: "Sign in to your account",
    email: "Email",
    phone: "Phone",
    emailAddress: "Email address",
    password: "Password",
    remember: "Remember Me",
    forgot: "Forgot password?",
    login: "Sign in to your account",
    phoneNumber: "Phone number (include country code)",
    otp: "One-time code",
    sendCode: "Send verification code",
    verify: "Verify and sign in",
    phoneHint: "We’ll send you a verification code by SMS.",
    orContinue: "OR CONTINUE WITH",
    google: "Continue with Google",
    noAccount: "Don't have an account?",
    signup: "Create account",
    footer: "Communication, made simple."
  }
};

function currentLang() {
  const saved = (() => {
    try {
      return localStorage.getItem("smartchat-language") || "auto";
    } catch {
      return "auto";
    }
  })();
  const raw = saved === "auto" ? (navigator.languages?.[0] || navigator.language || "en") : saved;
  const lang = String(raw).toLowerCase().split("-")[0];
  return { saved, lang: dictionaries[lang] ? lang : "en" };
}

function applyLanguage() {
  const { saved, lang } = currentLang();
  const copy = dictionaries[lang] || dictionaries.en;
  document.documentElement.lang = lang;
  document.documentElement.dir = ["ar", "ur", "fa", "he"].includes(lang) ? "rtl" : "ltr";
  document.documentElement.dataset.smartchatLanguage = lang;
  document.documentElement.dataset.smartchatLanguageMode = saved;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const v = copy[el.dataset.i18n];
    if (v) el.textContent = v;
  });
}

applyLanguage();

function notice(message, error = false) {
  const el = $("#notice");
  if (!el) return;
  el.textContent = message;
  el.classList.remove("hidden", "error");
  if (error) el.classList.add("error");
}

function clearNotice() {
  const el = $("#notice");
  if (!el) return;
  el.classList.add("hidden");
  el.classList.remove("error");
}

function setBusy(on, button) {
  state.busy = on;
  if (!button) return;
  if (on) {
    button.dataset.oldHtml = button.innerHTML;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    button.textContent = document.documentElement.lang === "en" ? "Please wait…" : "Inasubiri…";
  } else {
    button.disabled = false;
    button.removeAttribute("aria-busy");
    if (button.dataset.oldHtml) {
      button.innerHTML = button.dataset.oldHtml;
      delete button.dataset.oldHtml;
    }
  }
}

async function getClient() {
  if (state.client) return state.client;
  const remember = Boolean($("#remember")?.checked);
  const storage = remember ? localStorage : sessionStorage;
  const other = remember ? sessionStorage : localStorage;
  try {
    other.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.49.1");
  state.client = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage
    }
  });
  return state.client;
}

function switchMethod(method) {
  state.method = method;
  state.otpSent = false;

  const isEmail = method === "email";
  $("#email-form")?.classList.toggle("hidden", !isEmail);
  $("#phone-form")?.classList.toggle("hidden", isEmail);

  $("#email-tab")?.classList.toggle("active", isEmail);
  $("#email-tab")?.setAttribute("aria-selected", String(isEmail));

  $("#phone-tab")?.classList.toggle("active", !isEmail);
  $("#phone-tab")?.setAttribute("aria-selected", String(!isEmail));

  $("#otp-wrap")?.classList.add("hidden");
  const phoneSpan = $("#phone-submit [data-i18n]") || $("#phone-submit span");
  if (phoneSpan) {
    phoneSpan.textContent = dictionaries[document.documentElement.lang]?.sendCode || dictionaries.en.sendCode;
  }
  clearNotice();
}

$("#email-tab")?.addEventListener("click", () => switchMethod("email"));
$("#phone-tab")?.addEventListener("click", () => switchMethod("phone"));

$("#toggle-password")?.addEventListener("click", () => {
  const p = $("#password");
  if (!p) return;
  const show = p.type === "password";
  p.type = show ? "text" : "password";
  $("#toggle-password")?.setAttribute("aria-pressed", String(show));
});

$("#email-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (state.busy) return;

  const email = ($("#email")?.value || "").trim();
  const password = $("#password")?.value || "";
  if (!email || password.length < 6) {
    notice("Weka barua pepe sahihi na nenosiri lenye angalau herufi 6.", true);
    return;
  }

  const button = e.submitter || e.currentTarget.querySelector(".primary-button");
  setBusy(true, button);
  clearNotice();

  try {
    const supabase = await getClient();
    let result;
    if (state.mode === "signup") {
      result = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: location.origin + location.pathname }
      });
      if (!result.error) {
        notice("Akaunti imeombwa. Angalia barua pepe yako kuthibitisha akaunti kabla ya kuingia.");
      }
    } else {
      result = await supabase.auth.signInWithPassword({ email, password });
      if (!result.error) {
        await recordSecurityEvent(supabase, "login");
        notice("Umeingia. Tunaandaa SmartChat…");
        afterAuth();
      }
    }
    if (result.error) throw result.error;
  } catch (err) {
    notice(friendly(err), true);
  } finally {
    setBusy(false, button);
  }
});

$("#google")?.addEventListener("click", async () => {
  if (state.busy) return;
  const b = $("#google");
  setBusy(true, b);
  clearNotice();

  try {
    const supabase = await getClient();
    const redirectTo =
      location.origin +
      location.pathname.replace(/[^/]*$/, "index.html") +
      (nextPath ? "?next=" + encodeURIComponent(nextPath) : "");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo }
    });
    if (error) throw error;
  } catch (err) {
    notice(friendly(err) + " Hakikisha Google provider imewezeshwa kwenye Supabase Auth.", true);
    setBusy(false, b);
  }
});

$("#phone-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (state.busy) return;

  const b = $("#phone-submit");
  const phone = ($("#phone-number")?.value || "").replace(/[\s()-]/g, "");
  if (!phone.startsWith("+") || phone.length < 9) {
    notice("Weka namba ya simu pamoja na code ya nchi (mfano +2557XXXXXXXX).", true);
    return;
  }

  setBusy(true, b);
  clearNotice();

  try {
    const supabase = await getClient();
    if (!state.otpSent) {
      const { error } = await supabase.auth.signInWithOtp({
        phone,
        options: { shouldCreateUser: false }
      });
      if (error) throw error;
      state.otpSent = true;
      $("#otp-wrap")?.classList.remove("hidden");
      const span = b?.querySelector("[data-i18n]") || b?.querySelector("span");
      if (span) {
        span.textContent = dictionaries[document.documentElement.lang]?.verify || dictionaries.en.verify;
      }
      notice("Msimbo umetumwa ikiwa namba na huduma ya SMS vimewekwa sawa.");
    } else {
      const token = ($("#otp-code")?.value || "").trim();
      if (!/^\d{6}$/.test(token)) {
        notice("Ingiza msimbo wa OTP wa tarakimu 6.", true);
        return;
      }
      const { error } = await supabase.auth.verifyOtp({ phone, token, type: "sms" });
      if (error) throw error;
      await recordSecurityEvent(supabase, "login", { method: "sms_otp" });
      notice("Namba imethibitishwa. Tunaandaa SmartChat…");
      afterAuth();
    }
  } catch (err) {
    notice(friendly(err) + " Hakikisha Phone Auth na mtoa huduma wa SMS vimewezeshwa Supabase.", true);
  } finally {
    setBusy(false, b);
  }
});

$("#forgot")?.addEventListener("click", async () => {
  const email = ($("#email")?.value || "").trim();
  if (!email) {
    notice("Kwanza weka barua pepe yako kwenye sehemu ya barua pepe.", true);
    $("#email")?.focus();
    return;
  }
  try {
    const supabase = await getClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: location.origin + location.pathname
    });
    if (error) throw error;
    notice("Ombi la kubadilisha nenosiri limetumwa. Angalia barua pepe yako.");
  } catch (err) {
    notice(friendly(err), true);
  }
});

$("#signup")?.addEventListener("click", () => {
  location.href = "./signup.html" + (nextPath ? "?next=" + encodeURIComponent(nextPath) : "");
});

async function recordSecurityEvent(supabase, event_type, metadata = {}) {
  try {
    await supabase.functions.invoke("security-events", {
      body: {
        action: "record",
        event_type,
        metadata: {
          device_type: "browser",
          platform: navigator.platform || "unknown",
          browser: navigator.userAgent.slice(0, 80),
          method: state.method,
          ...metadata
        }
      }
    });
  } catch (error) {
    console.warn("Security event could not be recorded:", error?.message || error);
  }
}

function friendly(err) {
  const m = String(err?.message || err || "Hitilafu isiyojulikana");
  if (/Failed to fetch|fetch failed|NetworkError/i.test(m)) {
    return "Imeshindikana kuwasiliana na huduma. Hakikisha intaneti ipo kisha jaribu tena.";
  }
  if (/Invalid login credentials/i.test(m)) {
    return "Barua pepe au nenosiri si sahihi.";
  }
  if (/Email not confirmed/i.test(m)) {
    return "Thibitisha barua pepe yako kwanza kupitia ujumbe tuliokutumia.";
  }
  return m;
}

supabaseRedirectCheck();

async function supabaseRedirectCheck() {
  try {
    const url = new URL(location.href);
    if (url.searchParams.has("code")) {
      const s = await getClient();
      const { error } = await s.auth.exchangeCodeForSession(url.href);
      if (error) throw error;
      await recordSecurityEvent(s, "login", { method: "oauth" });
      afterAuth();
    }
  } catch (e) {
    notice(friendly(e), true);
  }
}

console.info("SmartChat login screen ready.");
