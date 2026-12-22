import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

// Hali ya awali (Default State) ya Avatar
const defaultState = {
  face: 'oval',
  hair: 'fade',
  eyes: 'natural',
  mouth: 'smile',
  glasses: 'round',
  beard: 'short',
  body: 'average',
  outfit: 'tee',
  shoes: 'sneakers',
  bg: 'mint',
  skin: '#92583e',
  hairColor: '#211a18',
  outfitColor: '#087f68'
};

let state = { ...defaultState };

// Pakia avatar iliyohifadhiwa kama ipo
try {
  const saved = localStorage.getItem('smartchat_avatar');
  if (saved) state = { ...defaultState, ...JSON.parse(saved) };
} catch (e) {
  console.warn('Haikuweza kusoma localStorage:', e);
}

const bgMap = {
  mint: 'radial-gradient(circle at 50% 22%, #e8fbf5, #b4e2d5)',
  sky: 'radial-gradient(circle at 50% 22%, #f0f8ff, #b8d8f0)',
  sunset: 'radial-gradient(circle at 50% 22%, #fff1e6, #f4c0a2)',
  lavender: 'radial-gradient(circle at 50% 22%, #f6f0ff, #d4c4ee)',
  dark: 'radial-gradient(circle at 50% 22%, #2c3e50, #121c24)'
};

const stage = document.getElementById('avatar-preview');
const messageEl = document.getElementById('avatar-message');

// 1. Setup ya Three.js Scene
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, stage.clientWidth / stage.clientHeight, 0.1, 100);
camera.position.set(0, 0.8, 5.2);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(stage.clientWidth, stage.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.innerHTML = '';
stage.appendChild(renderer.domElement);

// 2. Mwanga wa Studio (Studio Lighting)
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x8ea0b2, 0.95);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.15);
keyLight.position.set(3, 5, 4);
keyLight.castShadow = true;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xd4ebff, 0.55);
fillLight.position.set(-4, 2, 3);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0x9be7d8, 0.6);
rimLight.position.set(0, 3, -4);
scene.add(rimLight);

// Kundi kuu la Avatar
const avatarGroup = new THREE.Group();
scene.add(avatarGroup);

// Msaada wa kutengeneza Material laini ya 3D
function matteMat(color, roughness = 0.62, metalness = 0.05) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

// 3. Kujenga Avatar
function buildAvatar() {
  // Futa sehemu za zamani
  while (avatarGroup.children.length > 0) {
    const child = avatarGroup.children[0];
    avatarGroup.remove(child);
  }

  // Sasisha background ya stage
  stage.style.background = bgMap[state.bg] || bgMap.mint;

  const skinMat = matteMat(state.skin, 0.52);
  const hairMat = matteMat(state.hairColor, 0.78);
  const outfitMat = matteMat(state.outfitColor, 0.72);
  const darkMat = matteMat('#1f262d', 0.45, 0.25);
  const whiteMat = matteMat('#f8fafc', 0.3);

  // Vipimo vya mwili
  const bodyScaleX = state.body === 'slim' ? 0.88 : state.body === 'broad' ? 1.16 : 1.0;

  // --- KICHWA ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.18, 0);

  let faceScale = [1, 1.12, 0.96];
  if (state.face === 'round') faceScale = [1.08, 1.04, 1.0];
  if (state.face === 'square') faceScale = [1.04, 1.08, 0.98];

  const headGeo = new THREE.SphereGeometry(0.62, 36, 36);
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.scale.set(...faceScale);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Masikio
  const earGeo = new THREE.SphereGeometry(0.14, 18, 18);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(-0.62 * faceScale[0], -0.02, -0.04);
  leftEar.scale.set(0.6, 1.1, 0.65);
  const rightEar = leftEar.clone();
  rightEar.position.x = 0.62 * faceScale[0];
  headGroup.add(leftEar, rightEar);

  // Pua
  const noseGeo = new THREE.SphereGeometry(0.085, 20, 20);
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.position.set(0, -0.04, 0.59);
  nose.scale.set(1.05, 0.85, 0.95);
  headGroup.add(nose);

  // Nyusi (Eyebrows)
  const browGeo = new THREE.BoxGeometry(0.22, 0.055, 0.04);
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.21, 0.24, 0.54);
  leftBrow.rotation.z = 0.1;
  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.21, 0.24, 0.54);
  rightBrow.rotation.z = -0.1;
  headGroup.add(leftBrow, rightBrow);

  // Macho (Eyes)
  const eyeScaleY = state.eyes === 'wide' ? 1.25 : state.eyes === 'smile' ? 0.55 : 1.0;
  [-0.21, 0.21].forEach((x) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(x, 0.09, 0.52);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 20), whiteMat);
    sclera.scale.set(1, eyeScaleY, 0.55);
    eyeGroup.add(sclera);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.058, 16, 16), matteMat('#1c1411', 0.18));
    pupil.position.set(0, 0, 0.045);
    pupil.scale.set(1, Math.min(eyeScaleY, 1.1), 0.6);
    eyeGroup.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    glint.position.set(0.022, 0.025, 0.078);
    eyeGroup.add(glint);

    headGroup.add(eyeGroup);
  });

  // Tabasamu / Mdomo (Mouth)
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.24, 0.54);
  if (state.mouth === 'smile') {
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 12, 24, Math.PI), matteMat('#4a2018', 0.5));
    smile.rotation.z = Math.PI;
    mouthGroup.add(smile);
  } else if (state.mouth === 'grin') {
    const mouthBack = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), matteMat('#5b241d', 0.6));
    mouthBack.scale.set(1.2, 0.8, 0.35);
    const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.04), whiteMat);
    teeth.position.set(0, -0.02, 0.04);
    mouthGroup.add(mouthBack, teeth);
  } else {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.028, 0.03), matteMat('#5c2e24', 0.5));
    mouthGroup.add(line);
  }
  headGroup.add(mouthGroup);

  // Miwani (Glasses)
  if (state.glasses !== 'none') {
    const gGroup = new THREE.Group();
    gGroup.position.set(0, 0.09, 0.57);
    const frameMat = matteMat('#232931', 0.35, 0.5);

    if (state.glasses === 'round') {
      const l = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.02, 12, 28), frameMat);
      l.position.x = -0.21;
      const r = l.clone();
      r.position.x = 0.21;
      gGroup.add(l, r);
    } else {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.21, 0.03), new THREE.MeshStandardMaterial({ color: '#1f2933', wireframe: true }));
      l.position.x = -0.21;
      const r = l.clone();
      r.position.x = 0.21;
      gGroup.add(l, r);
    }

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.024, 0.025), frameMat);
    gGroup.add(bridge);
    headGroup.add(gGroup);
  }

  // Ndevu (Beard)
  if (state.beard !== 'none') {
    if (state.beard === 'moustache' || state.beard === 'short' || state.beard === 'full') {
      const stache = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 10, 18, Math.PI), hairMat);
      stache.position.set(0, -0.17, 0.54);
      headGroup.add(stache);
    }
    if (state.beard === 'short' || state.beard === 'full') {
      const jawSize = state.beard === 'full' ? 0.64 : 0.61;
      const jaw = new THREE.Mesh(new THREE.SphereGeometry(jawSize, 28, 20, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44), hairMat);
      jaw.scale.set(faceScale[0] * 0.99, faceScale[1] * 0.96, faceScale[2] * 0.97);
      jaw.position.y = state.beard === 'full' ? -0.05 : -0.01;
      headGroup.add(jaw);
    }
  }

  // Nywele (Hair)
  if (state.hair === 'fade') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.64, 30, 20, 0, Math.PI * 2, 0, Math.PI * 0.48), hairMat);
    cap.position.y = 0.08;
    cap.scale.set(faceScale[0], 0.92, faceScale[2]);
    headGroup.add(cap);
  } else if (state.hair === 'afro') {
    const afro = new THREE.Mesh(new THREE.SphereGeometry(0.84, 32, 32), hairMat);
    afro.position.set(0, 0.25, -0.08);
    headGroup.add(afro);
  } else if (state.hair === 'curly') {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 14), hairMat);
      puff.position.set(Math.cos(a) * 0.45, 0.48 + (i % 2) * 0.08, Math.sin(a) * 0.4);
      headGroup.add(puff);
    }
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 20), hairMat);
    top.position.set(0, 0.55, -0.05);
    headGroup.add(top);
  } else if (state.hair === 'long') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.65, 30, 20, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
    cap.position.y = 0.06;
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.56, 1.35, 24), hairMat);
    back.position.set(0, -0.35, -0.2);
    headGroup.add(cap, back);
  } else if (state.hair === 'hijab') {
    const wrap = new THREE.Mesh(new THREE.SphereGeometry(0.72, 32, 32), outfitMat);
    wrap.position.set(0, 0.03, -0.06);
    wrap.scale.set(1.02, 1.12, 1.04);
    headGroup.add(wrap);
  }

  avatarGroup.add(headGroup);

  // --- SHINGO ---
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.36, 20), skinMat);
  neck.position.set(0, 0.42, 0);
  avatarGroup.add(neck);

  // --- KIWILIWILI NA MAVAZI (Torso & Outfit) ---
  const torsoGeo = new THREE.CylinderGeometry(0.48 * bodyScaleX, 0.44 * bodyScaleX, 1.25, 26);
  const torso = new THREE.Mesh(torsoGeo, outfitMat);
  torso.position.set(0, -0.3, 0);
  torso.castShadow = true;
  avatarGroup.add(torso);

  if (state.outfit === 'hoodie') {
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.11, 14, 24), outfitMat);
    hood.position.set(0, 0.32, -0.06);
    hood.rotation.x = Math.PI / 2.2;
    avatarGroup.add(hood);
  } else if (state.outfit === 'formal') {
    const tie = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 4), darkMat);
    tie.rotation.x = Math.PI;
    tie.position.set(0, -0.05, 0.47 * (bodyScaleX > 1 ? 1.05 : 1));
    avatarGroup.add(tie);
  } else if (state.outfit === 'jacket') {
    const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.18, 0.12), whiteMat);
    innerShirt.position.set(0, -0.3, 0.41);
    avatarGroup.add(innerShirt);
  }

  // Mikono (Arms)
  [-1, 1].forEach((side) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.54 * bodyScaleX, 0.18, 0);
    armGroup.rotation.z = side * -0.18;

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.48, 18), outfitMat);
    sleeve.position.y = -0.18;
    armGroup.add(sleeve);

    const lowerArm = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.105, 0.65, 18), skinMat);
    lowerArm.position.y = -0.62;
    armGroup.add(lowerArm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), skinMat);
    hand.position.y = -0.98;
    armGroup.add(hand);

    avatarGroup.add(armGroup);
  });

  // Suruali (Legs)
  const pantsMat = matteMat('#2a3540', 0.8);
  [-0.22, 0.22].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.95, 18), pantsMat);
    leg.position.set(x, -1.32, 0);
    avatarGroup.add(leg);

    // Viatu (Shoes)
    const shoeColor = state.shoes === 'formal' ? '#1e1916' : state.shoes === 'boots' ? '#5c3c24' : '#ffffff';
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.42), matteMat(shoeColor, 0.5));
    shoe.position.set(x, -1.82, 0.08);
    avatarGroup.add(shoe);
  });

  avatarGroup.position.y = 0.15;
}

// 4. Kuzungusha Avatar 360° (Drag/Touch Rotation)
let isDragging = false;
let prevX = 0;
let targetRotationY = 0;
let currentRotationY = 0;

function onDown(x) {
  isDragging = true;
  prevX = x;
}
function onMove(x) {
  if (!isDragging) return;
  const delta = x - prevX;
  targetRotationY += delta * 0.012;
  prevX = x;
}
function onUp() {
  isDragging = false;
}

stage.addEventListener('pointerdown', (e) => onDown(e.clientX));
window.addEventListener('pointermove', (e) => onMove(e.clientX));
window.addEventListener('pointerup', onUp);

// Loop ya Animation
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  currentRotationY += (targetRotationY - currentRotationY) * 0.1;
  avatarGroup.rotation.y = currentRotationY;

  // Mwendo mdogo wa kupumua (Idle breathing)
  avatarGroup.position.y = 0.15 + Math.sin(t * 2.2) * 0.025;

  renderer.render(scene, camera);
}

// 5. Kuunganisha Vidhibiti vya HTML
const selectBindings = [
  ['avatar-face', 'face'],
  ['avatar-hair', 'hair'],
  ['avatar-eyes', 'eyes'],
  ['avatar-mouth', 'mouth'],
  ['avatar-glasses', 'glasses'],
  ['avatar-beard', 'beard'],
  ['avatar-body', 'body'],
  ['avatar-outfit', 'outfit'],
  ['avatar-bg', 'bg'],
  ['avatar-shoes', 'shoes']
];

function syncUI() {
  selectBindings.forEach(([id, key]) => {
    const el = document.getElementById(id);
    if (el) el.value = state[key];
  });

  document.querySelectorAll('[data-skin]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.skin === state.skin);
  });
  document.querySelectorAll('[data-haircolor]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.haircolor === state.hairColor);
  });
  document.querySelectorAll('[data-outfit]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.outfit === state.outfitColor);
  });
}

selectBindings.forEach(([id, key]) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('change', (e) => {
    state[key] = e.target.value;
    buildAvatar();
  });
});

function bindPalette(selector, dataAttr, stateKey) {
  document.querySelectorAll(selector).forEach((btn) => {
    btn.addEventListener('click', () => {
      state[stateKey] = btn.dataset[dataAttr];
      syncUI();
      buildAvatar();
    });
  });
}

bindPalette('[data-skin]', 'skin', 'skin');
bindPalette('[data-haircolor]', 'haircolor', 'hairColor');
bindPalette('[data-outfit]', 'outfit', 'outfitColor');

function showMessage(text) {
  if (!messageEl) return;
  messageEl.textContent = text;
  setTimeout(() => {
    if (messageEl.textContent === text) messageEl.textContent = '';
  }, 3000);
}

// Vitufe vya Reset, Save na Profile Picture
document.getElementById('avatar-reset')?.addEventListener('click', () => {
  state = { ...defaultState };
  targetRotationY = 0;
  syncUI();
  buildAvatar();
  showMessage('Avatar imerudishwa mwanzoni.');
});

document.getElementById('avatar-save')?.addEventListener('click', () => {
  localStorage.setItem('smartchat_avatar', JSON.stringify(state));
  showMessage('Avatar imehifadhiwa kikamilifu!');
});

document.getElementById('avatar-use-profile')?.addEventListener('click', () => {
  const imgData = renderer.domElement.toDataURL('image/png');
  localStorage.setItem('smartchat_avatar_img', imgData);
  showMessage('Picha imehifadhiwa kama Profile Picture!');
});

document.getElementById('avatar-open-profile')?.addEventListener('click', () => {
  window.location.href = './profile.html';
});

// Resize support
window.addEventListener('resize', () => {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});

// Anza
syncUI();
buildAvatar();
animate();
