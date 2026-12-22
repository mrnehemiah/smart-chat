const STORAGE_KEY = 'smartchat_auth_session_v1';
const REMEMBER_EMAIL_KEY = 'smartchat_remember_email_v1';

// DOM references
const emailTab = document.getElementById('email-tab');
const phoneTab = document.getElementById('phone-tab');
const emailForm = document.getElementById('email-form');
const phoneForm = document.getElementById('phone-form');

const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const togglePasswordBtn = document.getElementById('toggle-password');
const rememberInput = document.getElementById('remember');
const forgotBtn = document.getElementById('forgot');

const phoneInput = document.getElementById('phone-number');
const otpWrap = document.getElementById('otp-wrap');
const otpInput = document.getElementById('otp-code');
const phoneSubmitBtn = document.getElementById('phone-submit');

const googleBtn = document.getElementById('google');
const signupBtn = document.getElementById('signup');
const noticeEl = document.getElementById('notice');
const authOverflow = document.getElementById('auth-overflow');

let otpSent = false;
let isSubmitting = false;

function showNotice(message, type = 'info') {
  if (!noticeEl) return;
  noticeEl.textContent = message;
  noticeEl.className = `notice notice--${type}`;
  noticeEl.classList.remove('hidden');
}

function hideNotice() {
  if (!noticeEl) return;
  noticeEl.textContent = '';
  noticeEl.classList.add('hidden');
}

function setButtonLoading(btn, loading, textOverride) {
  if (!btn) return;
  btn.disabled = loading;
  btn.dataset.loading = loading ? 'true' : 'false';
  const label = btn.querySelector('[data-i18n]');
  if (textOverride && label) {
    if (!btn.dataset.origLabel) btn.dataset.origLabel = label.textContent;
    label.textContent = textOverride;
  } else if (!loading && btn.dataset.origLabel && label) {
    label.textContent = btn.dataset.origLabel;
  }
}

// Badili kati ya Email na Phone tabs
function switchMethod(method) {
  const isEmail = method === 'email';
  hideNotice();

  emailTab?.classList.toggle('active', isEmail);
  emailTab?.setAttribute('aria-selected', String(isEmail));

  phoneTab?.classList.toggle('active', !isEmail);
  phoneTab?.setAttribute('aria-selected', String(!isEmail));

  emailForm?.classList.toggle('hidden', !isEmail);
  phoneForm?.classList.toggle('hidden', isEmail);

  if (isEmail) {
    emailInput?.focus();
  } else {
    phoneInput?.focus();
  }
}

emailTab?.addEventListener('click', () => switchMethod('email'));
phoneTab?.addEventListener('click', () => switchMethod('phone'));

// Onyesha / ficha nenosiri
togglePasswordBtn?.addEventListener('click', () => {
  if (!passwordInput) return;
  const reveal = passwordInput.type === 'password';
  passwordInput.type = reveal ? 'text' : 'password';
  togglePasswordBtn.setAttribute('aria-pressed', String(reveal));
  togglePasswordBtn.setAttribute(
    'aria-label',
    reveal ? 'Ficha nenosiri' : 'Onyesha nenosiri'
  );
});

// Pakia barua pepe iliyohifadhiwa na Remember Me
try {
  const savedEmail = localStorage.getItem(REMEMBER_EMAIL_KEY);
  if (savedEmail && emailInput) {
    emailInput.value = savedEmail;
    if (rememberInput) rememberInput.checked = true;
  }
} catch {
  // Ignore storage errors
}

// Uthibitisho wa Email Login
function isValidEmail(val) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
}

emailForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (isSubmitting) return;

  const email = (emailInput?.value || '').trim();
  const password = passwordInput?.value || '';
  const submitBtn = emailForm.querySelector('button[type="submit"]');

  if (!isValidEmail(email)) {
    showNotice('Tafadhali weka barua pepe sahihi.', 'error');
    emailInput?.focus();
    return;
  }

  if (password.length < 6) {
    showNotice('Nenosiri linapaswa kuwa na herufi angalau 6.', 'error');
    passwordInput?.focus();
    return;
  }

  isSubmitting = true;
  hideNotice();
  setButtonLoading(submitBtn, true, 'Inaingia...');

  try {
    // TODO: Unganisha hapa na auth API yako (mfano Firebase / Supabase / backend)
    await new Promise((r) => setTimeout(r, 450));

    if (rememberInput?.checked) {
      localStorage.setItem(REMEMBER_EMAIL_KEY, email);
    } else {
      localStorage.removeItem(REMEMBER_EMAIL_KEY);
    }

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ method: 'email', identifier: email, ts: Date.now() })
    );

    showNotice('Umeingia kikamilifu! Inakuelekeza...', 'success');
    window.location.href = './chats.html';
  } catch {
    showNotice('Imeshindwa kuingia. Jaribu tena.', 'error');
  } finally {
    isSubmitting = false;
    setButtonLoading(submitBtn, false);
  }
});

// Umesahau nenosiri
forgotBtn?.addEventListener('click', () => {
  const email = (emailInput?.value || '').trim();
  if (!isValidEmail(email)) {
    showNotice('Andika barua pepe yako kwanza ili kutuma link ya kurejesha nenosiri.', 'error');
    emailInput?.focus();
    return;
  }
  // TODO: Unganisha na endpoint ya reset password
  showNotice(`Link ya kurejesha nenosiri imetumwa kwenda ${email}.`, 'success');
});

// Uthibitisho wa Simu & OTP
function normalizePhone(val) {
  return val.replace(/[^\d+]/g, '').trim();
}

phoneForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (isSubmitting) return;

  const phone = normalizePhone(phoneInput?.value || '');
  if (phone.length < 9 || !phone.startsWith('+')) {
    showNotice('Weka namba ya simu pamoja na code ya nchi (mfano +2557XXXXXXXX).', 'error');
    phoneInput?.focus();
    return;
  }

  isSubmitting = true;
  hideNotice();

  try {
    if (!otpSent) {
      setButtonLoading(phoneSubmitBtn, true, 'Inatuma msimbo...');
      // TODO: Tuma OTP kupitia backend / SMS provider
      await new Promise((r) => setTimeout(r, 450));

      otpSent = true;
      otpWrap?.classList.remove('hidden');
      const label = phoneSubmitBtn?.querySelector('[data-i18n]');
      if (label) {
        label.textContent = 'Thibitisha OTP';
        phoneSubmitBtn.dataset.origLabel = 'Thibitisha OTP';
      }
      showNotice(`Msimbo wa OTP umetumwa kwenda ${phone}.`, 'success');
      otpInput?.focus();
    } else {
      const code = (otpInput?.value || '').trim();
      if (!/^\d{6}$/.test(code)) {
        showNotice('Ingiza msimbo wa OTP wa tarakimu 6.', 'error');
        otpInput?.focus();
        return;
      }

      setButtonLoading(phoneSubmitBtn, true, 'Inathibitisha...');
      // TODO: Thibitisha OTP kupitia backend
      await new Promise((r) => setTimeout(r, 450));

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ method: 'phone', identifier: phone, ts: Date.now() })
      );
      showNotice('Namba imethibitishwa! Inakuelekeza...', 'success');
      window.location.href = './chats.html';
    }
  } catch {
    showNotice('Hitilafu imetokea kwenye uthibitisho wa simu.', 'error');
  } finally {
    isSubmitting = false;
    setButtonLoading(phoneSubmitBtn, false);
  }
});

// Ukibadilisha namba ya simu baada ya OTP kutumwa, weka upya hali ya OTP
phoneInput?.addEventListener('input', () => {
  if (!otpSent) return;
  otpSent = false;
  otpWrap?.classList.add('hidden');
  if (otpInput) otpInput.value = '';
  const label = phoneSubmitBtn?.querySelector('[data-i18n]');
  if (label) {
    label.textContent = 'Tuma msimbo wa uthibitisho';
    phoneSubmitBtn.dataset.origLabel = 'Tuma msimbo wa uthibitisho';
  }
});

// Google Sign-In
googleBtn?.addEventListener('click', async () => {
  if (isSubmitting) return;
  isSubmitting = true;
  hideNotice();
  googleBtn.disabled = true;

  try {
    // TODO: Unganisha na OAuth / Google Identity Services
    await new Promise((r) => setTimeout(r, 350));
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ method: 'google', identifier: 'google-user', ts: Date.now() })
    );
    window.location.href = './chats.html';
  } catch {
    showNotice('Imeshindwa kuendelea na Google.', 'error');
  } finally {
    isSubmitting = false;
    googleBtn.disabled = false;
  }
});

// Jisajili
signupBtn?.addEventListener('click', () => {
  window.location.href = './signup.html';
});

// Funga menyu ya overflow ukibonyeza nje au Escape
document.addEventListener('click', (e) => {
  if (authOverflow?.open && !authOverflow.contains(e.target)) {
    authOverflow.open = false;
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && authOverflow?.open) {
    authOverflow.open = false;
  }
});
