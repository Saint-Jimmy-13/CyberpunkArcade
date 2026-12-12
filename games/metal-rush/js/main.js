// ============================================================
// main.js
// ============================================================

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as TWEEN from '@tweenjs/tween.js';
import { CONFIG } from './config.js';
import { Car } from './Car.js';

// ------------------------------------------------------------
// STATO GLOBALE
// ------------------------------------------------------------
const state = {
  phase: 'menu',            // menu | loading | intro | countdown | racing | finished
  difficulty: null,
  cameraMode: 0,
  atmosphere: 'day',
  editorMode: false,
  timeLeft: 0,
  raceStart: 0,
  nextCheckpoint: 0,
  debugOverlay: false,
};

const input = { throttle: 0, steer: 0, handbrake: false };
const keys = new Set();

const editor = {
  spawn: { ...CONFIG.car.spawn },
  spawnHeadingDeg: CONFIG.car.spawnHeadingDeg,
  checkpoints: [],
  clocks: [],
  markers: [],
};

// ------------------------------------------------------------
// RENDERER / SCENA / CAMERA
// ------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;                       // <-- OMBRE
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.atmospheres.day.sky);
scene.fog = new THREE.Fog(CONFIG.atmospheres.day.sky, 250, 900);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 3000);
camera.position.set(0, 120, 220);

const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.enabled = false;

// ------------------------------------------------------------
// LUCI (ambiente + emisferica + sole/luna direzionale con ombre)
// ------------------------------------------------------------
const ambient = new THREE.AmbientLight(0xffffff, 0.35);
scene.add(ambient);

const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x3d4a33, 0.55);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff3e0, 2.4);
sun.position.set(120, 220, 80);
sun.castShadow = true;
sun.shadow.mapSize.set(CONFIG.graphics.shadowMapSize, CONFIG.graphics.shadowMapSize);
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 900;
const S = 90;
sun.shadow.camera.left = -S; sun.shadow.camera.right = S;
sun.shadow.camera.top = S;   sun.shadow.camera.bottom = -S;
sun.shadow.bias = -0.0004;
scene.add(sun);
scene.add(sun.target);
const sunOffset = new THREE.Vector3(120, 220, 80); // aggiornato dall'atmosfera

// ------------------------------------------------------------
// RIFLESSI DINAMICI: CubeCamera -> envMap sulla carrozzeria
// ------------------------------------------------------------
const cubeRT = new THREE.WebGLCubeRenderTarget(CONFIG.graphics.envMapSize, {
  generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
});
const cubeCamera = new THREE.CubeCamera(1, 1500, cubeRT);
scene.add(cubeCamera);

// ------------------------------------------------------------
// TERRENO —  varianti scelte da CONFIG.ground.style:
// ------------------------------------------------------------

function makeGroundGradientTexture() {
  const G = CONFIG.ground.gradient;
  const size = G.resolution ?? 2048;

  // estensione del terreno in unità di mondo (serve per convertire i raggi in pixel)
  const worldW = CONFIG.ground.shape === 'square' ? CONFIG.ground.squareSize : CONFIG.ground.radiusX * 2;
  const worldH = CONFIG.ground.shape === 'square' ? CONFIG.ground.squareSize : CONFIG.ground.radiusZ * 2;

  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');

  const inner = '#' + new THREE.Color(G.innerColor).getHexString();
  const outer = '#' + new THREE.Color(G.outerColor).getHexString();

  g.fillStyle = outer;
  g.fillRect(0, 0, size, size);

  const rx = (G.radiusX / worldW) * size;
  const rz = (G.radiusZ / worldH) * size;

  g.save();
  g.translate(size / 2, size / 2);
  g.scale(1, rz / rx);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  const stop = Math.min(Math.max(G.innerStop ?? 0.45, 0), 0.99);
  grad.addColorStop(0, inner);
  grad.addColorStop(stop, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  const h = size / (rz / rx);
  g.fillRect(-size / 2, -h / 2, size, h);
  g.restore();

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const groundMat = new THREE.MeshStandardMaterial({
  color: CONFIG.ground.style === 'color' ? CONFIG.ground.color : 0xffffff,
  roughness: 1.0,
});
if (CONFIG.ground.style === 'gradient') {
  groundMat.map = makeGroundGradientTexture();
}
const groundGeo = CONFIG.ground.shape === 'square'
  ? new THREE.PlaneGeometry(CONFIG.ground.squareSize, CONFIG.ground.squareSize)
  : new THREE.CircleGeometry(1, 96);
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
if (CONFIG.ground.shape !== 'square') {
  ground.scale.set(CONFIG.ground.radiusX, CONFIG.ground.radiusZ, 1); // cerchio -> ellisse
}
ground.receiveShadow = true;
scene.add(ground);

// ------------------------------------------------------------
// CARICAMENTO ASSET
// ------------------------------------------------------------
const texLoader = new THREE.TextureLoader();
const gltfLoader = new GLTFLoader();

let car = null;
let track = null;
let clockTemplate = null;
const carTextures = [];
const groundTextures = [];
const carTexSettings = { ...CONFIG.car.texture };
const groundTexSettings = { ...CONFIG.ground.texture };
const trackMeshes = [];
const checkpointObjs = [];   // { pos, beacon, ring, taken }
const clockObjs = [];        // { pos, obj, taken, phase }

function loadTexture(url) {
  return new Promise((res, rej) => texLoader.load(url, t => {
    t.colorSpace = url.includes('Color') ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    res(t);
  }, undefined, rej));
}

const WRAP_MODES = {
  repeat: THREE.RepeatWrapping,
  clamp:  THREE.ClampToEdgeWrapping,
  mirror: THREE.MirroredRepeatWrapping,
};

function applyTextureSettings(tex, s = {}) {
  tex.wrapS = WRAP_MODES[s.wrapS ?? 'repeat'] ?? THREE.RepeatWrapping;
  tex.wrapT = WRAP_MODES[s.wrapT ?? 'repeat'] ?? THREE.RepeatWrapping;
  tex.repeat.set(s.repeatX ?? 1, s.repeatY ?? 1);
  tex.offset.set(s.offsetX ?? 0, s.offsetY ?? 0);
  tex.center.set(0.5, 0.5);
  tex.rotation = s.rotation ?? 0;
  tex.anisotropy = Math.min(s.anisotropy ?? 1, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

/** texture a scacchi generata al volo (per il traguardo) */
function makeCheckerTexture(cols = 12, rows = 2, cell = 32) {
  const cv = document.createElement('canvas');
  cv.width = cols * cell; cv.height = rows * cell;
  const g = cv.getContext('2d');
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      g.fillStyle = (r + c) % 2 ? '#101014' : '#f4f4f2';
      g.fillRect(c * cell, r * cell, cell, cell);
    }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const loadGLTF = (url, onProgress) => new Promise((res, rej) =>
  gltfLoader.load(url, res, onProgress, rej));

async function loadAssets(onProgress) {
  // 1) Metallic PBR textures for the car chassis
  onProgress(5, 'Loading car textures…');
  const P = CONFIG.paths.metalPlates;
  const [color, normal, roughness, metalness] = await Promise.all([
    loadTexture(P.color), loadTexture(P.normal), loadTexture(P.roughness), loadTexture(P.metalness),
  ]);
  carTextures.push(color, normal, roughness, metalness);
  for (const t of carTextures) applyTextureSettings(t, carTexSettings);

  // 2) Car (hierarchical model built in Car.js)
  onProgress(20, 'Building car…');
  car = new Car({ color, normal, roughness, metalness });
  car.bodyMaterial.envMap = cubeRT.texture;
  scene.add(car.root);

  // 3) Circuit
  onProgress(30, 'Loading circuit…');
  const gltf = await loadGLTF(CONFIG.paths.circuit,
    e => { if (e.total) onProgress(30 + (e.loaded / e.total) * 50, 'Loading circuit…'); });

  track = gltf.scene;

  // normalizzazione: riscala a targetSize, centra, appoggia su y=0
  let box = new THREE.Box3().setFromObject(track);
  const size = box.getSize(new THREE.Vector3());
  const scale = CONFIG.track.targetSize / Math.max(size.x, size.y, size.z);
  track.scale.setScalar(scale);

  box = new THREE.Box3().setFromObject(track);
  const center = box.getCenter(new THREE.Vector3());
  track.position.x -= center.x;
  track.position.z -= center.z;
  track.position.y -= box.min.y - CONFIG.track.yOffset;

  track.traverse(obj => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      trackMeshes.push(obj);
    }
  });
  scene.add(track);
  track.updateMatrixWorld(true);

  // 4) Orologio (bonus tempo)
  onProgress(85, 'Loading clocks…');
  try {
    const clockGltf = await loadGLTF(CONFIG.paths.clock);
    clockTemplate = clockGltf.scene;
    // normalizza l'altezza del modello e centralo
    const cb = new THREE.Box3().setFromObject(clockTemplate);
    const cs = cb.getSize(new THREE.Vector3());
    const k = CONFIG.clock.height / Math.max(cs.x, cs.y, cs.z);
    clockTemplate.scale.setScalar(k);
    const cc = cb.getCenter(new THREE.Vector3()).multiplyScalar(k);
    clockTemplate.position.sub(cc);
    clockTemplate.traverse(o => { if (o.isMesh) o.castShadow = true; });
  } catch (e) {
    console.warn('low_poly_clock.glb non trovato: gli orologi useranno un segnaposto.', e);
    clockTemplate = null;
  }

  // 5) Checkpoint e orologi dalle coordinate in config
  state.editorMode = CONFIG.checkpoints.length === 0;
  if (!state.editorMode) {
    CONFIG.checkpoints.forEach((c, i) => {
      const isLast = i === CONFIG.checkpoints.length - 1;
      if (isLast && CONFIG.checkpoints.length >= 2) {
        const prev = CONFIG.checkpoints[i - 1];
        const yaw = Math.atan2(c.x - prev.x, c.z - prev.z);
        checkpointObjs.push(makeFinishGate(c, yaw));
      } else {
        checkpointObjs.push(makeCheckpoint(c, isLast));
      }
    });
    CONFIG.clocks.forEach(c => clockObjs.push(makeClock(c)));
    refreshCheckpoints();   // mostra solo il primo checkpoint
  }

  onProgress(100, 'Ready!');
}

// ------------------------------------------------------------
// UTILITÀ: quota della pista in un punto (raycast dall'alto)
// ------------------------------------------------------------
const utilRay = new THREE.Raycaster();
const DOWN = new THREE.Vector3(0, -1, 0);

function trackHeightAt(x, z, fromY = 300) {
  utilRay.set(new THREE.Vector3(x, fromY, z), DOWN);
  utilRay.far = fromY + 50;
  const hits = utilRay.intersectObjects(trackMeshes, false);
  return hits.length ? hits[0].point.y : 0;
}

// ------------------------------------------------------------
// CHECKPOINT: colonna luminosa + anello rotante
// ------------------------------------------------------------
function makeCheckpoint({ x, z }, isFinish) {
  const y = trackHeightAt(x, z);
  const R = CONFIG.checkpoint.radius;

  const group = new THREE.Group();
  group.position.set(x, y, z);

  const beaconMat = new THREE.MeshBasicMaterial({
    color: isFinish ? 0xe6392f : 0xffb347,
    transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide,
  });
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(R * 0.55, R * 0.55, CONFIG.checkpoint.beaconHeight, 24, 1, true),
    beaconMat
  );
  beacon.position.y = CONFIG.checkpoint.beaconHeight / 2;
  group.add(beacon);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(R * 0.55, 0.35, 10, 40),
    new THREE.MeshBasicMaterial({ color: beaconMat.color })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.0;
  group.add(ring);

  scene.add(group);
  return { pos: new THREE.Vector3(x, y, z), group, beacon, ring, taken: false, isFinish };
}

// ------------------------------------------------------------
// TRAGUARDO
// ------------------------------------------------------------
function makeFinishGate({ x, z }, yaw) {
  const y = trackHeightAt(x, z);
  const R = CONFIG.checkpoint.radius;
  const halfW = R * 0.75;
  const H = 8.5;

  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = yaw;

  // pali laterali
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe6392f, metalness: 0.4, roughness: 0.4 });
  for (const s of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, H, 12), poleMat);
    pole.position.set(s * halfW, H / 2, 0);
    pole.castShadow = true;
    group.add(pole);
  }

  // striscione a scacchi in alto
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(halfW * 2, 1.8, 0.18),
    new THREE.MeshBasicMaterial({ map: makeCheckerTexture(14, 2) })
  );
  banner.position.y = H - 0.9;
  group.add(banner);

  // striscia a scacchi sull'asfalto (linea del traguardo)
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(halfW * 2, 4),
    new THREE.MeshBasicMaterial({ map: makeCheckerTexture(14, 3) })
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.y = 0.08;
  group.add(strip);

  // colonna e anello rossi (coerenti con gli altri checkpoint)
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(halfW, halfW, CONFIG.checkpoint.beaconHeight, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xe6392f, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })
  );
  beacon.position.y = CONFIG.checkpoint.beaconHeight / 2;
  group.add(beacon);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(halfW, 0.35, 10, 40),
    new THREE.MeshBasicMaterial({ color: 0xe6392f })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.0;
  group.add(ring);

  scene.add(group);
  return { pos: new THREE.Vector3(x, y, z), group, beacon, ring, taken: false, isFinish: true };
}

// ------------------------------------------------------------
// VISIBILITÀ PROGRESSIVA: è visibile SOLO il checkpoint da
// prendere; il successivo appare (con un tween "pop") quando
// prendi quello corrente.
// ------------------------------------------------------------
function refreshCheckpoints(animateReveal = false) {
  checkpointObjs.forEach((c, i) => {
    const show = i === state.nextCheckpoint && !c.taken;
    if (show && !c.group.visible && animateReveal) {
      c.group.visible = true;
      c.group.scale.setScalar(0.01);
      new TWEEN.Tween(c.group.scale)
        .to({ x: 1, y: 1, z: 1 }, 650)
        .easing(TWEEN.Easing.Back.Out)
        .start();
    } else {
      c.group.visible = show;
      c.group.scale.setScalar(1);
    }
  });
}

// ------------------------------------------------------------
// OROLOGI (+5s)
// ------------------------------------------------------------
function makeClock({ x, z }) {
  const y = trackHeightAt(x, z);
  let obj;
  if (clockTemplate) {
    obj = clockTemplate.clone(true);
  } else { // segnaposto se il glb manca
    obj = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.2),
      new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xffb347, emissiveIntensity: 0.6 })
    );
  }
  const holder = new THREE.Group();
  holder.add(obj);

  // piccola LUCE dentro l'orologio
  const glow = new THREE.PointLight(0xffb347, CONFIG.clock.lightIntensity, CONFIG.clock.lightDistance, 2);
  glow.position.y = 0.4;
  holder.add(glow);

  holder.position.set(x, y + CONFIG.clock.hoverY, z);
  scene.add(holder);
  return { pos: new THREE.Vector3(x, y, z), holder, glow, taken: false, phase: Math.random() * Math.PI * 2, baseY: y + CONFIG.clock.hoverY };
}

function animateClocks(t) {
  for (const c of clockObjs) {
    if (c.taken) continue;
    c.holder.rotation.y = t * 1.4 + c.phase;
    c.holder.position.y = c.baseY + Math.sin(t * 2 + c.phase) * 0.35;
  }
}

function collectClock(c) {
  c.taken = true;
  state.timeLeft += CONFIG.clock.bonusSeconds;
  showMessage(`+${CONFIG.clock.bonusSeconds} SECONDS`);
  // tween di raccolta: sale, la luce si spegne e scompare
  new TWEEN.Tween(c.glow).to({ intensity: 0 }, 400).start();
  new TWEEN.Tween(c.holder.position).to({ y: c.holder.position.y + 4 }, 450)
    .easing(TWEEN.Easing.Quadratic.Out).start();
  new TWEEN.Tween(c.holder.scale).to({ x: 0.01, y: 0.01, z: 0.01 }, 450)
    .easing(TWEEN.Easing.Back.In)
    .onComplete(() => scene.remove(c.holder))
    .start();
}

// ------------------------------------------------------------
// ATMOSFERA (giorno / tramonto / notte)
// ------------------------------------------------------------
function applyAtmosphere(name, instant = false) {
  const A = CONFIG.atmospheres[name];
  state.atmosphere = name;
  sunOffset.set(...A.sunPos);
  sun.color.set(A.sunColor);
  const skyColor = new THREE.Color(A.sky);

  if (instant) {
    sun.intensity = A.sunIntensity;
    ambient.intensity = A.ambient;
    hemi.intensity = A.hemi;
    scene.background.copy(skyColor);
    scene.fog.color.copy(skyColor);
  } else {
    const from = {
      sun: sun.intensity, ambient: ambient.intensity, hemi: hemi.intensity,
      r: scene.background.r, g: scene.background.g, b: scene.background.b,
    };
    new TWEEN.Tween(from)
      .to({ sun: A.sunIntensity, ambient: A.ambient, hemi: A.hemi, r: skyColor.r, g: skyColor.g, b: skyColor.b }, 1200)
      .easing(TWEEN.Easing.Quadratic.InOut)
      .onUpdate(v => {
        sun.intensity = v.sun; ambient.intensity = v.ambient; hemi.intensity = v.hemi;
        scene.background.setRGB(v.r, v.g, v.b);
        scene.fog.color.setRGB(v.r, v.g, v.b);
      })
      .start();
  }
  if (car) car.setHeadlights(A.headlights);
}
/*
function cycleAtmosphere() {
  const order = ['day', 'sunset', 'night'];
  const next = order[(order.indexOf(state.atmosphere) + 1) % order.length];
  applyAtmosphere(next);
  showMessage({ day: 'GIORNO', sunset: 'TRAMONTO', night: 'NOTTE' }[next]);
}
*/
// ------------------------------------------------------------
// INPUT UTENTE
// ------------------------------------------------------------
window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && window.parent !== window) {
    window.parent.postMessage({ type: 'arcade:close' }, window.location.origin);
    return;
  }
  keys.add(e.code);
  if (state.phase !== 'racing' && state.phase !== 'finished') return;
  if (e.code === 'KeyC') state.cameraMode = (state.cameraMode + 1) % 4;
  if (e.code === 'KeyH') car.setHeadlights(!car.headlightsOn);
  //if (e.code === 'KeyN') cycleAtmosphere();
  if (e.code === 'KeyR') resetCar();
  if (e.code === 'KeyX') toggleDebugOverlay();
  // controllo a runtime dell'applicazione delle texture
  if (e.code === 'KeyT') cycleWrapMode(carTexSettings, carTextures, 'CARROZZERIA');
  if (e.code === 'KeyG' && groundTextures.length) cycleWrapMode(groundTexSettings, groundTextures, 'TERRENO');
  if (e.code === 'Digit1' && groundTextures.length) changeRepeat(groundTexSettings, groundTextures, 1 / 1.25, 'TERRENO');
  if (e.code === 'Digit2' && groundTextures.length) changeRepeat(groundTexSettings, groundTextures, 1.25, 'TERRENO');
  if (e.code === 'Digit3') changeRepeat(carTexSettings, carTextures, 1 / 1.25, 'CARROZZERIA');
  if (e.code === 'Digit4') changeRepeat(carTexSettings, carTextures, 1.25, 'CARROZZERIA');
  if (state.editorMode) handleEditorKeys(e.code);
});
window.addEventListener('keyup', e => keys.delete(e.code));

function readInput() {
  input.throttle = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0)
                 + (keys.has('KeyS') || keys.has('ArrowDown') ? -1 : 0);
  input.steer = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
              + (keys.has('KeyD') || keys.has('ArrowRight') ? -1 : 0);
  input.handbrake = keys.has('Space');
}

function resetCar() {
  car.reset(CONFIG.car.spawn, CONFIG.car.spawnHeadingDeg);
  snapCarToTrack();     // <-- lo spawn si aggancia alla PISTA, non al terreno
  dropInCar();
}

function snapCarToTrack() {
  const y = trackHeightAt(car.root.position.x, car.root.position.z);
  car.root.position.y = y;
}

// ------------------------------------------------------------
// MODALITÀ EDITOR: trova le coordinate guidando sul circuito
// ------------------------------------------------------------
function handleEditorKeys(code) {
  const p = car.root.position;
  const round = v => Math.round(v * 10) / 10;

  if (code === 'KeyK') {
    editor.checkpoints.push({ x: round(p.x), z: round(p.z) });
    editor.markers.push(makeCheckpoint({ x: p.x, z: p.z }, false));
    showMessage(`CHECKPOINT ${editor.checkpoints.length} SALVATO`);
  }
  if (code === 'KeyJ') {
    editor.clocks.push({ x: round(p.x), z: round(p.z) });
    const m = makeClock({ x: p.x, z: p.z });
    clockObjs.push(m);
    editor.markers.push(m);
    showMessage(`OROLOGIO ${editor.clocks.length} SALVATO`);
  }
  if (code === 'KeyB') {
    editor.spawn = { x: round(p.x), z: round(p.z) };
    editor.spawnHeadingDeg = Math.round(THREE.MathUtils.radToDeg(car.heading)) % 360;
    showMessage('SPAWN IMPOSTATO QUI');
  }
  if (code === 'KeyU') {
    const last = editor.markers.pop();
    if (last) {
      scene.remove(last.group || last.holder);
      if (last.group) editor.checkpoints.pop();
      else { editor.clocks.pop(); clockObjs.pop(); }
      showMessage('ANNULLATO');
    }
  }
  if (code === 'KeyO') exportEditorData();
}

function exportEditorData() {
  const out =
`// === incolla questi valori in js/config.js ===
car: {  // sostituisci solo spawn e spawnHeadingDeg
  spawn: { x: ${editor.spawn.x}, z: ${editor.spawn.z} },
  spawnHeadingDeg: ${editor.spawnHeadingDeg},
},
checkpoints: ${JSON.stringify(editor.checkpoints)},
clocks: ${JSON.stringify(editor.clocks)},`;
  console.log(out);
  if (navigator.clipboard) navigator.clipboard.writeText(out).catch(() => {});
  showMessage('COORDINATE COPIATE (vedi console)');
}

// ------------------------------------------------------------
// MODALITÀ DI APPLICAZIONE DELLE TEXTURE A RUNTIME
//   T = cicla il wrap della carrozzeria (repeat -> clamp -> mirror)
//   G = cicla il wrap del terreno
//   1/2 = meno/più ripetizioni sul terreno
//   3/4 = meno/più ripetizioni sulla carrozzeria
// NB: con repeat = 1 le modalità sembrano uguali; aumenta le
// ripetizioni (tasto 4) per vedere bene la differenza sul modello.
// ------------------------------------------------------------
const WRAP_ORDER = ['repeat', 'clamp', 'mirror'];

function cycleWrapMode(settings, textures, label) {
  const next = WRAP_ORDER[(WRAP_ORDER.indexOf(settings.wrapS) + 1) % WRAP_ORDER.length];
  settings.wrapS = settings.wrapT = next;
  for (const t of textures) applyTextureSettings(t, settings);
  showMessage(`${label}: WRAP ${next.toUpperCase()}`);
}

function changeRepeat(settings, textures, factor, label) {
  settings.repeatX = Math.max(0.25, Math.round(settings.repeatX * factor * 100) / 100);
  settings.repeatY = Math.max(0.25, Math.round(settings.repeatY * factor * 100) / 100);
  for (const t of textures) applyTextureSettings(t, settings);
  showMessage(`${label}: REPEAT ${settings.repeatX} × ${settings.repeatY}`);
}

function toggleDebugOverlay() {
  state.debugOverlay = !state.debugOverlay;
  document.getElementById('debug-overlay').classList.toggle('hidden', !state.debugOverlay);
}

// ------------------------------------------------------------
// ANIMAZIONI TWEEN.JS
// ------------------------------------------------------------
function dropInCar() {
  const groundY = car.root.position.y;
  car.root.position.y = groundY + 12;
  new TWEEN.Tween(car.root.position)
    .to({ y: groundY }, 900)
    .easing(TWEEN.Easing.Bounce.Out)
    .start();
}

function cameraIntro(onDone) {
  state.phase = 'intro';
  
  // Imposta la posizione iniziale basandoti sulla posizione dell'auto
  // Esempio: 20 unità sopra, 30 unità indietro, 30 unità a destra
  camera.position.set(
    car.root.position.x + 90, 
    car.root.position.y + 30, 
    car.root.position.z - 60
  );

  const behind = chaseCameraTarget();
  new TWEEN.Tween(camera.position)
    .to({ x: behind.pos.x, y: behind.pos.y, z: behind.pos.z }, 5200)
    .easing(TWEEN.Easing.Cubic.InOut)
    .onUpdate(() => camera.lookAt(car.root.position))
    .onComplete(onDone)
    .start();
}

function runCountdown(onDone) {
  state.phase = 'countdown';
  const el = document.getElementById('countdown');
  el.classList.remove('hidden');
  const steps = ['3', '2', '1', 'GO!'];
  let i = 0;
  const next = () => {
    if (i >= steps.length) { el.classList.add('hidden'); onDone(); return; }
    el.textContent = steps[i++];
    const s = { v: 2.2, o: 0 };
    new TWEEN.Tween(s)
      .to({ v: 1, o: 1 }, 350)
      .easing(TWEEN.Easing.Back.Out)
      .onUpdate(() => { el.style.transform = `scale(${s.v})`; el.style.opacity = s.o; })
      .chain(new TWEEN.Tween(s).to({ o: 0 }, 250).delay(400)
        .onUpdate(() => { el.style.opacity = s.o; }).onComplete(next))
      .start();
  };
  next();
}

// ------------------------------------------------------------
// CAMERE
// ------------------------------------------------------------
function chaseCameraTarget() {
  const back = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
  const pos = car.root.position.clone().addScaledVector(back, 11).add(new THREE.Vector3(0, 4.5, 0));
  return { pos, look: car.root.position.clone().add(new THREE.Vector3(0, 1.2, 0)) };
}

// ------------------------------------------------------------
// ANTI-OCCLUSIONE DELLA CAMERA
// ------------------------------------------------------------
const camRay = new THREE.Raycaster();
const CAM_MIN_DIST = 2.2;   // distanza minima della camera dalla macchina
const CAM_MARGIN = 0.5;     // margine di sicurezza dall'ostacolo

function resolveCameraObstruction(lookPoint, desiredPos) {
  const dir = desiredPos.clone().sub(lookPoint);
  const dist = dir.length();
  if (dist < 0.001) return desiredPos;
  dir.divideScalar(dist);

  camRay.set(lookPoint, dir);
  camRay.far = dist;
  const hits = camRay.intersectObjects(trackMeshes, false);
  if (hits.length === 0) return desiredPos;

  const safe = Math.max(hits[0].distance - CAM_MARGIN, CAM_MIN_DIST);
  return lookPoint.clone().addScaledVector(dir, safe);
}

function updateCamera(dt) {
  orbit.enabled = false;
  switch (state.cameraMode) {
  case 0: {
      const t = chaseCameraTarget();
      const target = resolveCameraObstruction(t.look, t.pos);
      const obstructed = target.distanceToSquared(t.pos) > 0.01;
      camera.position.lerp(target, Math.min(1, dt * (obstructed ? 10 : 4.5)));
      camera.lookAt(t.look);
      break;
    }
    case 1: {
      const fwd = new THREE.Vector3(-Math.sin(car.heading), 0, -Math.cos(car.heading));
      camera.position.copy(car.root.position).add(new THREE.Vector3(0, 1.7, 0)).addScaledVector(fwd, 0.6);
      camera.lookAt(car.root.position.clone().addScaledVector(fwd, 30).add(new THREE.Vector3(0, 1, 0)));
      break;
    }
    case 2: {
      orbit.enabled = true;
      orbit.target.copy(car.root.position).add(new THREE.Vector3(5, 5, 5));
      orbit.update();
      break;
    }
    case 3: {
      const look = car.root.position.clone().add(new THREE.Vector3(0, 1, 0));
      const desired = car.root.position.clone().add(new THREE.Vector3(0, 60, 0.1));
      const target = resolveCameraObstruction(look, desired);
      const obstructed = target.distanceToSquared(desired) > 0.01;
      camera.position.lerp(target, Math.min(1, dt * (obstructed ? 10 : 4)));
      camera.lookAt(car.root.position);
      break;
    }
  }
}

// ------------------------------------------------------------
// APPOGGIO SULLA PISTA
// ------------------------------------------------------------
const downRay = new THREE.Raycaster();

function followTrackHeight(dt) {
  const P = CONFIG.physics;
  const origin = car.root.position.clone();
  origin.y += P.stepUp;
  downRay.set(origin, DOWN);
  downRay.far = P.stepUp + P.maxDrop;

  const hits = downRay.intersectObjects(trackMeshes, false);
  if (hits.length > 0) {
    const targetY = hits[0].point.y;
    car.root.position.y += (targetY - car.root.position.y) * Math.min(1, dt * 12);
    return true;
  }
  // nessuna pista sotto: scendi verso il terreno e rallenta (fuori pista)
  car.root.position.y += (0 - car.root.position.y) * Math.min(1, dt * 8);
  car.speed *= P.offTrackSlowdown;
  return false;
}

// ------------------------------------------------------------
// COLLISIONE CON I MURI
// Tre raycast orizzontali (centro, ±30°) all'altezza del paraurti,
// nella direzione di marcia. Se colpiamo una superficie quasi
// verticale (|normale.y| bassa) entro wallProbeDistance:
// respingiamo la macchina lungo la normale e "rimbalza".
// ------------------------------------------------------------
const wallRay = new THREE.Raycaster();
const _n = new THREE.Vector3();

function handleWallCollisions() {
  const P = CONFIG.physics;
  if (Math.abs(car.speed) < 0.3) return;

  const dirSign = car.speed >= 0 ? 1 : -1;
  const baseAngle = car.heading + (dirSign < 0 ? Math.PI : 0);
  const origin = car.root.position.clone().add(new THREE.Vector3(0, 0.7, 0));

  for (const dA of [-0.5, 0, 0.5]) {
    const a = baseAngle + dA;
    const dir = new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a));
    wallRay.set(origin, dir);
    wallRay.far = P.wallProbeDistance;
    const hits = wallRay.intersectObjects(trackMeshes, false);
    if (hits.length === 0) continue;

    const hit = hits[0];
    if (!hit.face) continue;
    _n.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
    if (Math.abs(_n.y) > P.wallMaxNormalY) continue;   // è una rampa/pavimento, non un muro
    if (_n.dot(dir) > 0) _n.negate();

    // spingi fuori dal muro e rimbalza
    _n.y = 0; _n.normalize();
    const push = P.wallProbeDistance - hit.distance + 0.05;
    car.root.position.addScaledVector(_n, push);
    car.speed *= -P.wallBounce;
    showMessage('OUCH!');
    break;
  }
}

// ------------------------------------------------------------
// LOGICA CHECKPOINT / TEMPO
// ------------------------------------------------------------
function fmtTime(sec) {
  sec = Math.max(0, sec);
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(1).padStart(4, '0');
  return `${m}:${s}`;
}

function updateRaceLogic(dt) {
  // orologi
  for (const c of clockObjs) {
    if (!c.taken && car.root.position.distanceTo(c.holder.position) < CONFIG.clock.pickupRadius + 1.5) {
      collectClock(c);
    }
  }

  if (state.editorMode) return;

  state.timeLeft -= dt;
  if (state.timeLeft <= 0) { endRace(false); return; }

  const next = checkpointObjs[state.nextCheckpoint];
  if (next && !next.taken) {
    const d2 = (car.root.position.x - next.pos.x) ** 2 + (car.root.position.z - next.pos.z) ** 2;
    if (d2 < CONFIG.checkpoint.radius ** 2) {
      next.taken = true;
      state.nextCheckpoint++;
      refreshCheckpoints(true);
      if (state.nextCheckpoint >= checkpointObjs.length) { endRace(true); return; }
      const last = state.nextCheckpoint === checkpointObjs.length - 1;
      showMessage(last ? 'GO TO THE FINISH LINE!' : `CHECKPOINT ${state.nextCheckpoint}/${checkpointObjs.length}`);
    }
  }
}

function endRace(won) {
  state.phase = 'finished';
  const total = (performance.now() - state.raceStart) / 1000;
  document.getElementById('end-title').textContent = won ? 'FINISH!' : "TIME'S UP!";
  document.getElementById('end-stats').textContent = won
    ? `Track complete in ${fmtTime(total)}\nTime left: ${fmtTime(state.timeLeft)}\nDifficulty: ${CONFIG.difficulties[state.difficulty].label}`
    : `Checkpoints taken: ${state.nextCheckpoint}/${checkpointObjs.length}\nDifficulty: ${CONFIG.difficulties[state.difficulty].label}`;
  document.getElementById('end-screen').classList.remove('hidden');
}

let msgTimeout = null;
function showMessage(text) {
  const el = document.getElementById('hud-message');
  el.textContent = text;
  el.classList.remove('hidden');
  clearTimeout(msgTimeout);
  msgTimeout = setTimeout(() => el.classList.add('hidden'), 1600);
}

// ------------------------------------------------------------
// HUD
// ------------------------------------------------------------
function updateHUD() {
  const timeEl = document.getElementById('hud-time');
  if (state.editorMode) {
    document.getElementById('hud-checkpoint').textContent =
      `${editor.checkpoints.length} cp · ${editor.clocks.length} ⏱`;
    timeEl.textContent = '—';
  } else {
    document.getElementById('hud-checkpoint').textContent =
      `${state.nextCheckpoint}/${checkpointObjs.length}`;
    timeEl.textContent = fmtTime(state.timeLeft);
    timeEl.classList.toggle('time-critical', state.timeLeft < 10);
  }
  document.getElementById('hud-total').textContent =
    fmtTime((performance.now() - state.raceStart) / 1000);
  document.getElementById('hud-speed').textContent = car.speedKmh;

  if (state.debugOverlay) {
    const p = car.root.position;
    document.getElementById('debug-overlay').textContent =
      `x: ${p.x.toFixed(1)}  y: ${p.y.toFixed(1)}  z: ${p.z.toFixed(1)}  heading: ${Math.round(THREE.MathUtils.radToDeg(car.heading)) % 360}°`;
  }
}

// ------------------------------------------------------------
// FLUSSO: menu -> loading -> intro -> countdown -> gara
// ------------------------------------------------------------

let music = null;

document.querySelectorAll('.btn-difficulty').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.btn-difficulty').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    state.difficulty = btn.dataset.difficulty;
    const start = document.getElementById('btn-start');
    start.disabled = false;
    start.textContent = 'START';
  });
});

document.getElementById('btn-start').addEventListener('click', async () => {
  // start the background music
  if (!music) { music = new Audio('metalrush.mp3'); music.loop = true; music.volume = 0.4; }
  music.currentTime = 0;
  music.play().catch(() => {});

  document.getElementById('start-screen').classList.add('hidden');
  const loading = document.getElementById('loading-screen');
  loading.classList.remove('hidden');
  state.phase = 'loading';

  try {
    await loadAssets((pct, text) => {
      document.getElementById('loader-bar').style.width = pct + '%';
      document.getElementById('loading-text').textContent = text;
    });
  } catch (err) {
    document.getElementById('loading-text').textContent =
      'Loading error: could not load circuit, clock, or car textures.';
    console.error(err);
    return;
  }

  loading.classList.add('hidden');

  const diff = CONFIG.difficulties[state.difficulty];
  applyAtmosphere(diff.atmosphere, true);   // facile=giorno, media=tramonto, difficile=notte
  if (!state.editorMode) refreshCheckpoints();

  car.reset(CONFIG.car.spawn, CONFIG.car.spawnHeadingDeg);
  snapCarToTrack();
  dropInCar();

  cameraIntro(() => {
    runCountdown(() => {
      state.phase = 'racing';
      state.timeLeft = diff.timeLimit;
      state.nextCheckpoint = 0;
      state.raceStart = performance.now();
      document.getElementById('hud').classList.remove('hidden');
      if (state.editorMode) {
        toggleDebugOverlay();
        showMessage('MODALITÀ EDITOR — K: checkpoint · J: orologio · B: spawn · O: esporta');
      } else {
        showMessage(`YOU HAVE ${Math.round(diff.timeLimit)} SECONDS!`);
      }
    });
  });
});

document.getElementById('btn-restart').addEventListener('click', () => location.reload());

// bottone nell'HUD: torna alla schermata iniziale (ricarica la pagina,
// così scena, timer e stato ripartono puliti)
document.getElementById('btn-menu').addEventListener('click', e => {
  e.currentTarget.blur();   // evita che SPACE "riprema" il bottone
  location.reload();
});

// ------------------------------------------------------------
// LOOP PRINCIPALE
// ------------------------------------------------------------
const clock = new THREE.Clock();
let frame = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  TWEEN.update();

  if (car) {
    animateClocks(t);

    // l'anello del checkpoint attivo pulsa
    const active = checkpointObjs[state.nextCheckpoint];
    if (active && active.group.visible) {
      const pulse = 1 + Math.sin(t * 3.2) * 0.08;
      active.ring.scale.set(pulse, pulse, 1);
    }

    if (state.phase === 'racing') {
      readInput();
      car.update(dt, input, CONFIG.difficulties[state.difficulty]);
      handleWallCollisions();
      followTrackHeight(dt);
      updateRaceLogic(dt);
      updateHUD();
      updateCamera(dt);
    } else if (state.phase === 'finished') {
      car.update(dt, { throttle: 0, steer: 0, handbrake: true }, CONFIG.difficulties[state.difficulty]);
      followTrackHeight(dt);
      updateCamera(dt);
    }

    // il sole e la sua area d'ombra seguono la macchina
    sun.position.copy(car.root.position).add(sunOffset);
    sun.target.position.copy(car.root.position);

    if (frame % CONFIG.graphics.envMapEveryNFrames === 0) {
      cubeCamera.position.copy(car.root.position).add(new THREE.Vector3(0, 1.5, 0));
      car.root.visible = false;
      cubeCamera.update(renderer, scene);
      car.root.visible = true;
    }
    frame++;
  }

  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});