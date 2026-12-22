const STORAGE_KEY = 'smartchat_bubble_studio_v1';
const PRESETS_KEY = 'smartchat_bubble_presets_v1';

const BUILTIN_PRESETS = {
  emerald: {
    dark: { outA: '#a3f0d4', outB: '#65dcb8', incoming: '#23434a', outText: '#07352a', inText: '#e9f7f3' },
    light: { outA: '#a3f0d4', outB: '#65dcb8', incoming: '#e8f1ee', outText: '#07352a', inText: '#20352e' }
  },
  ocean: {
    dark: { outA: '#7dd3fc', outB: '#38bdf8', incoming: '#1e3a5f', outText: '#082f49', inText: '#e0f2fe' },
    light: { outA: '#93c5fd', outB: '#3b82f6', incoming: '#e8f1fb', outText: '#0f294a', inText: '#172554' }
  },
  graphite: {
    dark: { outA: '#cbd5e1', outB: '#94a3b8', incoming: '#27303f', outText: '#0f172a', inText: '#f1f5f9' },
    light: { outA: '#cbd5e1', outB: '#64748b', incoming: '#eceff3', outText: '#0f172a', inText: '#1e293b' }
  },
  sunset: {
    dark: { outA: '#fdba74', outB: '#fb7185', incoming: '#432735', outText: '#3b0d19', inText: '#fff1f2' },
    light: { outA: '#fed7aa', outB: '#fb923c', incoming: '#fdf0e8', outText: '#431407', inText: '#4a1d14' }
  }
};

const DEFAULT_STATE = {
  previewMode: 'dark',
  colors: {
    dark: { ...BUILTIN_PRESETS.emerald.dark },
    light: { ...BUILTIN_PRESETS.emerald.light }
  },
  shape: 19,
  width: 76,
  spacing: 9,
  font: 14,
  grouping: true,
  animation: true,
  doubleTap: true,
  haptics: true,
  privacy: {
    hideNotificationPreview: false,
    copyRestriction: false,
    forwardRestriction: false,
    screenshotNotice: true
  }
};

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function mergeState(saved) {
  const base = deepClone(DEFAULT_STATE);
  if (!saved || typeof saved !== 'object') return base;
  return {
    ...base,
    ...saved,
    colors: {
      dark: { ...base.colors.dark, ...(saved.colors?.dark || {}) },
      light: { ...base.colors.light, ...(saved.colors?.light || {}) }
    },
    privacy: {
      ...base.privacy,
      ...(saved.privacy || {})
    }
  };
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return mergeState(raw ? JSON.parse(raw) : null);
  } catch {
    return deepClone(DEFAULT_STATE);
  }
}

function loadCustomPresets() {
  try {
    const raw = localStorage.getItem(PRESETS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCustomPresets(presets) {
  localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
}

// DOM references
const previewCard = document.getElementById('bs-preview-card');
const previewChat = document.getElementById('bs-preview-chat');
const modeLabel = document.getElementById('bs-mode-label');
const statusEl = document.getElementById('bs-status');
const savedPresetsEl = document.getElementById('bs-saved-presets');
const presetNameInput = document.getElementById('bs-preset-name');

let state = loadSavedState();
let customPresets = loadCustomPresets();
let isDirty = false;

function setStatus(text, variant = '') {
  if (!statusEl) return;
  statusEl.textContent = text;
  statusEl.classList.remove('bs-status--dirty', 'bs-status--saved');
  if (variant) statusEl.classList.add(variant);
}

function markDirty(message = 'Mabadiliko yako bado hayajahifadhiwa.') {
  isDirty = true;
  previewCard?.classList.add('is-dirty');
  setStatus(message, 'bs-status--dirty');
}

function clearDirty(message = 'Mabadiliko yamehifadhiwa.') {
  isDirty = false;
  previewCard?.classList.remove('is-dirty');
  setStatus(message, 'bs-status--saved');
}

function triggerHaptic(ms = 12) {
  if (state.haptics && typeof navigator.vibrate === 'function') {
    navigator.vibrate(ms);
  }
}

function applyPreview() {
  const mode = state.previewMode === 'light' ? 'light' : 'dark';
  const palette = state.colors[mode] || state.colors.dark;

  if (previewCard) {
    previewCard.dataset.mode = mode;
    previewCard.style.setProperty('--bs-out-a', palette.outA);
    previewCard.style.setProperty('--bs-out-b', palette.outB);
    previewCard.style.setProperty('--bs-in-bg', palette.incoming);
    previewCard.style.setProperty('--bs-out-text', palette.outText);
    previewCard.style.setProperty('--bs-in-text', palette.inText);
    previewCard.style.setProperty('--bs-radius', `${state.shape}px`);
    previewCard.style.setProperty('--bs-bubble-width', `${state.width}%`);
    previewCard.style.setProperty('--bs-spacing', `${state.spacing}px`);
    previewCard.style.setProperty('--bs-font-size', `${state.font}px`);
  }

  if (modeLabel) {
    modeLabel.textContent = mode === 'dark' ? 'Dark preview' : 'Light preview';
  }

  if (previewChat) {
    previewChat.dataset.grouping = String(Boolean(state.grouping));
    previewChat.querySelectorAll('.bs-sample').forEach((el, idx) => {
      if (!state.animation) {
        el.style.opacity = '1';
        el.style.transform = 'none';
        return;
      }
      el.style.opacity = '0';
      el.style.transform = 'scale(0.96) translateY(4px)';
      requestAnimationFrame(() => {
        setTimeout(() => {
          el.style.opacity = '1';
          el.style.transform = '';
        }, idx * 45);
      });
    });
  }

  // Update preview mode buttons
  document.querySelectorAll('[data-preview-mode]').forEach((btn) => {
    const active = btn.dataset.previewMode === mode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  // Update range outputs
  const shapeOut = document.getElementById('bs-shape-value');
  const widthOut = document.getElementById('bs-width-value');
  const spacingOut = document.getElementById('bs-spacing-value');
  const fontOut = document.getElementById('bs-font-value');
  if (shapeOut) shapeOut.textContent = `${state.shape} px`;
  if (widthOut) widthOut.textContent = `${state.width}%`;
  if (spacingOut) spacingOut.textContent = `${state.spacing} px`;
  if (fontOut) fontOut.textContent = `${state.font} px`;
}

function syncControls() {
  // Color inputs
  document.querySelectorAll('[data-color]').forEach((input) => {
    const [theme, key] = input.dataset.color.split('.');
    if (state.colors[theme] && key in state.colors[theme]) {
      input.value = state.colors[theme][key];
    }
  });

  // Range & checkbox settings
  document.querySelectorAll('[data-setting]').forEach((input) => {
    const path = input.dataset.setting;
    if (path.startsWith('privacy.')) {
      const key = path.replace('privacy.', '');
      input.checked = Boolean(state.privacy[key]);
    } else if (input.type === 'checkbox') {
      input.checked = Boolean(state[path]);
    } else if (input.type === 'range') {
      input.value = String(state[path]);
    }
  });
}

function renderCustomPresets() {
  if (!savedPresetsEl) return;
  savedPresetsEl.innerHTML = '';

  const names = Object.keys(customPresets);
  if (!names.length) return;

  names.forEach((name) => {
    const wrap = document.createElement('div');
    wrap.style.display = 'inline-flex';
    wrap.style.alignItems = 'center';
    wrap.style.gap = '4px';

    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'bs-secondary';
    applyBtn.textContent = name;
    applyBtn.addEventListener('click', () => {
      state.colors = deepClone(customPresets[name]);
      syncControls();
      applyPreview();
      markDirty(`Preset "${name}" imetumika — bonyeza Save changes.`);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'bs-reset';
    delBtn.textContent = '×';
    delBtn.setAttribute('aria-label', `Futa preset ${name}`);
    delBtn.addEventListener('click', () => {
      delete customPresets[name];
      saveCustomPresets(customPresets);
      renderCustomPresets();
      setStatus(`Preset "${name}" imefutwa.`);
    });

    wrap.append(applyBtn, delBtn);
    savedPresetsEl.appendChild(wrap);
  });
}

// Event listeners: Preview mode switch
document.querySelectorAll('[data-preview-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.previewMode = btn.dataset.previewMode === 'light' ? 'light' : 'dark';
    applyPreview();
    triggerHaptic(8);
  });
});

// Event listeners: Colors
document.querySelectorAll('[data-color]').forEach((input) => {
  input.addEventListener('input', () => {
    const [theme, key] = input.dataset.color.split('.');
    if (state.colors[theme] && key in state.colors[theme]) {
      state.colors[theme][key] = input.value;
      applyPreview();
      markDirty();
    }
  });
});

// Event listeners: Sliders & toggles
document.querySelectorAll('[data-setting]').forEach((input) => {
  const eventName = input.type === 'range' ? 'input' : 'change';
  input.addEventListener(eventName, () => {
    const path = input.dataset.setting;
    if (path.startsWith('privacy.')) {
      const key = path.replace('privacy.', '');
      state.privacy[key] = input.checked;
    } else if (input.type === 'checkbox') {
      state[path] = input.checked;
    } else if (input.type === 'range') {
      state[path] = Number(input.value);
    }
    applyPreview();
    markDirty();
  });
});

// Event listeners: Built-in presets
document.querySelectorAll('[data-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.preset;
    const preset = BUILTIN_PRESETS[key];
    if (!preset) return;
    state.colors = deepClone(preset);
    syncControls();
    applyPreview();
    markDirty(`Preset "${btn.textContent.trim()}" imechaguliwa.`);
    triggerHaptic(10);
  });
});

// Save custom preset
document.getElementById('bs-save-preset')?.addEventListener('click', () => {
  const rawName = (presetNameInput?.value || '').trim();
  const name = rawName || `Custom ${Object.keys(customPresets).length + 1}`;
  customPresets[name] = deepClone(state.colors);
  saveCustomPresets(customPresets);
  if (presetNameInput) presetNameInput.value = '';
  renderCustomPresets();
  setStatus(`Preset "${name}" imehifadhiwa.`, 'bs-status--saved');
  triggerHaptic(12);
});

// Double-tap to ❤️ inside Live Preview
previewChat?.addEventListener('dblclick', (e) => {
  if (!state.doubleTap) return;
  const sample = e.target.closest('.bs-sample');
  if (!sample) return;

  const existing = sample.querySelector('.bs-reaction-badge');
  if (existing) {
    existing.remove();
  } else {
    const badge = document.createElement('span');
    badge.className = 'bs-reaction-badge';
    badge.textContent = '❤️';
    sample.appendChild(badge);
  }
  triggerHaptic(15);
});

// Reset & Save
document.getElementById('bs-reset')?.addEventListener('click', () => {
  state = deepClone(DEFAULT_STATE);
  syncControls();
  applyPreview();
  markDirty('Imewekwa upya — bonyeza Save changes ili kuhifadhi.');
});

document.getElementById('bs-save')?.addEventListener('click', () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    clearDirty('Mabadiliko yako yamehifadhiwa kikamilifu.');
    triggerHaptic(18);
  } catch {
    setStatus('Imeshindwa kuhifadhi kwenye browser storage.', 'bs-status--dirty');
  }
});

// Init
syncControls();
applyPreview();
renderCustomPresets();
setStatus(isDirty ? 'Mabadiliko yako bado hayajahifadhiwa.' : 'Tayari kuhariri.');
