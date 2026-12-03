import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MindARThree } from 'mindar-image-three';

// Exponemos THREE globalmente para osi-visuals.js
window.THREE = THREE;

/* ============================================================================
 * VISUALIZACIÓN MODELO OSI - WEBAR CON MINDAR (MindAR + Three.js)
 * ============================================================================
 * - Modo AR principal con MindAR (tracking por puntos visuales de ./targets.mind)
 * - Suavizado One-Euro + persistencia de 2s + botón Fijar modelo (📌)
 * - Modo Vista 3D sin cámara con OrbitControls (fallback automático si no hay cámara)
 * - 19 pasos completos (PC1/Recepción -> Router -> PC2)
 */

/* ============================================================================
 * 1. REFERENCIAS AL DOM
 * ============================================================================ */
const btnPlay = document.getElementById('btn-play');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnReset = document.getElementById('btn-reset');
const btnMode = document.getElementById('btn-mode');
const speedSelect = document.getElementById('speed-select');
const btnToggleView = document.getElementById('btn-toggle-view');
const btnLockAr = document.getElementById('btn-lock-ar');
const scaleSlider = document.getElementById('scale-slider');
const msgInput = document.getElementById('msg-input');
const routeSelect = document.getElementById('route-select');
const btnAudio = document.getElementById('btn-audio');

const markerBadge = document.getElementById('marker-badge');
const progressFill = document.getElementById('progress-fill');
const progressLabel = document.getElementById('progress-label');
const osiListItems = Array.from(document.querySelectorAll('#osi-list li'));

const badgeDevice = document.getElementById('badge-device');
const badgePhase = document.getElementById('badge-phase');
const badgeLayer = document.getElementById('badge-layer');
const stepTitleEl = document.getElementById('step-title');
const stepDescEl = document.getElementById('step-desc');
const stepIoEl = document.getElementById('step-io');
const packetStructureEl = document.getElementById('packet-structure');
const techFieldsEl = document.getElementById('tech-fields');

const summaryModal = document.getElementById('summary-modal');
const btnCloseSummary = document.getElementById('btn-close-summary');
const btnRepeatSummary = document.getElementById('btn-repeat-summary');

// Controles compactos para vista móvil
const didacticPanel = document.getElementById('didactic-panel');
const btnToggleDetails = document.getElementById('btn-toggle-details');
const btnToggleTools = document.getElementById('btn-toggle-tools');
const controlTools = document.getElementById('control-tools');

if (btnToggleDetails && didacticPanel) {
  btnToggleDetails.addEventListener('click', () => {
    const collapsed = didacticPanel.classList.toggle('is-collapsed');
    btnToggleDetails.textContent = collapsed ? 'Detalles ▾' : 'Ocultar ▴';
    btnToggleDetails.setAttribute('aria-expanded', String(!collapsed));
  });
}

if (btnToggleTools && controlTools) {
  btnToggleTools.addEventListener('click', () => {
    const isOpen = controlTools.classList.toggle('is-open');
    btnToggleTools.classList.toggle('active-mode', isOpen);
  });
}

/* ============================================================================
 * 2. INICIALIZACIÓN DE MINDAR + ESCENA + CÁMARAS + RENDERER
 * ============================================================================ */
const arContainer = document.getElementById('ar-container');
const mindarThree = new MindARThree({
  container: arContainer,
  imageTargetSrc: './targets.mind',
  filterMinCF: 0.0001,
  filterBeta: 0.001,
  missTolerance: 10,
  warmupTolerance: 3,
  uiScanning: 'no',
  uiLoading: 'no',
  uiError: 'no'
});

const { renderer, scene, camera } = mindarThree;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

scene.add(new THREE.AmbientLight(0xffffff, 0.92));
const dirLight = new THREE.DirectionalLight(0xffffff, 1.15);
dirLight.position.set(2, 4, 3);
scene.add(dirLight);

/* ============================================================================
 * 3. ANCLAJE MINDAR (CON ORIENTACIÓN + SUAVIZADO + PERSISTENCIA) Y VISTA 3D
 * ============================================================================ */
let isPreviewMode = false;
let isModelLocked = false;
let isTargetFound = false;
let lastMarkerSeenTime = 0;
let hasSeenMarkerOnce = false;
/* ----------------------------------------------------------------------------
 * CONFIGURACIÓN AR (ajusta aquí, sin tocar el resto del código)
 * ----------------------------------------------------------------------------
 * TARJETA_ANCHO_CM: ancho REAL de la imagen impresa (la que apuntas con la cámara).
 * MAQUETA_ANCHO_CM: ancho REAL de la maqueta en cm. Mídela y ajústalo.
 * La escala del modelo se calcula sola para que coincida con esas medidas.
 * ---------------------------------------------------------------------------- */
const AR_CONFIG = {
  TARJETA_ANCHO_CM: 8,
  MAQUETA_ANCHO_CM: 50,
  MARKER_GRACE_MS: 4000,        // Tiempo que el modelo sigue visible si se pierde la imagen
  PAUSE_ON_MARKER_LOSS: false,  // true = pausa la animación al perder la imagen
  LAYER_STACK_SCALE: 0.8        // Tamaño de las pilas de capas OSI (1 = tamaño original)
};
const MARKER_GRACE_MS = AR_CONFIG.MARKER_GRACE_MS;
let calibratedScale = 1; // Se calcula en calibrateModelScale()

const anchor = mindarThree.addAnchor(0);
anchor.onTargetFound = () => {
  isTargetFound = true;
};
anchor.onTargetLost = () => {
  isTargetFound = false;
};

// Grupo suavizado y persistente en AR
const smoothedGroup = new THREE.Group();
smoothedGroup.visible = false;
scene.add(smoothedGroup);

// MindAR usa plano XY (Z hacia arriba); rotamos +90° en X para que la maqueta (Y arriba) quede de pie sobre la imagen
const arOrientationGroup = new THREE.Group();
arOrientationGroup.rotation.x = Math.PI / 2;
smoothedGroup.add(arOrientationGroup);

const _targetPos = new THREE.Vector3();
const _targetQuat = new THREE.Quaternion();
const _targetScale = new THREE.Vector3();

// Cámara y grupo para Vista 3D sin cámara
const previewCamera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
previewCamera.position.set(0, 2.35, 3.85);

const orbitControls = new OrbitControls(previewCamera, renderer.domElement);
orbitControls.enableDamping = true;
orbitControls.target.set(0, 0.25, 0.45);
orbitControls.enabled = false;

const previewRoot = new THREE.Group();
previewRoot.visible = false;
const previewGrid = new THREE.GridHelper(5, 20, 0x334155, 0x1e293b);
previewGrid.position.set(0, -0.35, 0.5);
previewRoot.add(previewGrid);
scene.add(previewRoot);

window.addEventListener('resize', () => {
  previewCamera.aspect = window.innerWidth / window.innerHeight;
  previewCamera.updateProjectionMatrix();
  if (isPreviewMode) {
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
});

/* ============================================================================
 * 4. MAQUETA 3D DE LA RED (MISMA DISTRIBUCIÓN DE 2 NIVELES)
 * ============================================================================ */
const networkGroup = new THREE.Group();
arOrientationGroup.add(networkGroup);

// Escala final = calibración física (tarjeta vs maqueta) x ajuste manual del slider
function applyNetworkScale() {
  networkGroup.scale.setScalar(calibratedScale * parseFloat(scaleSlider.value));
}
scaleSlider.addEventListener('input', applyNetworkScale);

function createTextSprite(text, options = {}) {
  const {
    bgColor = 'rgba(15, 23, 42, 0.86)',
    borderColor = 'rgba(148, 163, 184, 0.65)',
    textColor = '#f8fafc',
    fontSize = 32,
    width = 360,
    height = 78,
    scale = [0.75, 0.16]
  } = options;

  const dpr = 3; // Más resolución interna para que el texto no se emborrone al reducirse en pantalla
  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  function draw(currentBg, currentBorder, currentTextColor) {
    ctx.clearRect(0, 0, width, height);
    const r = 14;
    const x = 4;
    const y = 4;
    const w = width - 8;
    const h = height - 8;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();

    ctx.fillStyle = currentBg;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = currentBorder;
    ctx.stroke();

    ctx.fillStyle = currentTextColor;
    ctx.font = `bold ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height / 2 + 1);
  }

  draw(bgColor, borderColor, textColor);
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false })
  );
  sprite.scale.set(scale[0], scale[1], 1);

  sprite.userData.setStyle = (state, accentColor = '#38bdf8') => {
    if (state === 'active') {
      draw(accentColor, '#ffffff', '#0b1120');
    } else if (state === 'done') {
      draw('rgba(15, 23, 42, 0.9)', accentColor, '#f8fafc');
    } else {
      draw('rgba(15, 23, 42, 0.78)', 'rgba(148, 163, 184, 0.5)', '#e2e8f0');
    }
    texture.needsUpdate = true;
  };

  return sprite;
}

function createDesktopPC(name, position, screenColor) {
  const pcGroup = new THREE.Group();
  pcGroup.position.copy(position);

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.55,
    metalness: 0.3
  });

  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.28), darkMat);
  tower.position.set(0.22, 0.17, 0);
  pcGroup.add(tower);

  const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.03), darkMat);
  monitor.position.set(-0.06, 0.22, 0);
  pcGroup.add(monitor);

  const screenMat = new THREE.MeshStandardMaterial({
    color: screenColor,
    emissive: screenColor,
    emissiveIntensity: 0.55
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.18), screenMat);
  screen.position.set(-0.06, 0.22, 0.017);
  pcGroup.add(screen);

  const keyboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.02, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x334155 })
  );
  keyboard.position.set(-0.06, 0.01, 0.14);
  pcGroup.add(keyboard);

  const label = createTextSprite(name, { scale: [0.85, 0.18] });
  label.position.set(0, 0.52, 0);
  pcGroup.add(label);

  networkGroup.add(pcGroup);
  return { group: pcGroup, screenMat };
}

function createLaptopNode(name, position) {
  const g = new THREE.Group();
  g.position.copy(position);

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.02, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 })
  );
  base.position.y = 0.01;
  g.add(base);

  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.17, 0.015),
    new THREE.MeshStandardMaterial({ color: 0x475569 })
  );
  lid.position.set(0, 0.1, -0.09);
  g.add(lid);

  const label = createTextSprite(name, { scale: [0.72, 0.15] });
  label.position.set(0, 0.34, 0);
  g.add(label);

  networkGroup.add(g);
  return g;
}

function createCenterServersAndRouter(position) {
  const group = new THREE.Group();
  group.position.copy(position);

  const rackLeft = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.52, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 })
  );
  rackLeft.position.set(-0.16, 0.26, 0);
  group.add(rackLeft);

  const rackRight = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.52, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.5 })
  );
  rackRight.position.set(0.16, 0.26, 0);
  group.add(rackRight);

  const routerMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    emissive: 0x0f172a,
    emissiveIntensity: 0.25,
    roughness: 0.35
  });
  const routerBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.24), routerMat);
  routerBody.position.set(0, 0.58, 0);
  group.add(routerBody);

  const leds = [];
  [0x22c55e, 0x06b6d4, 0x22c55e, 0xeab308, 0x3b82f6].forEach((color, idx) => {
    const ledMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.9
    });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), ledMat);
    led.position.set(-0.18 + idx * 0.09, 0.59, 0.125);
    group.add(led);
    leds.push({ mat: ledMat, phase: idx * 1.2 });
  });

  const label = createTextSprite('Router / Servidores', { scale: [0.92, 0.18] });
  label.position.set(0, 0.85, 0);
  group.add(label);

  networkGroup.add(group);
  return { group, routerMat, leds };
}

// Nivel superior elevado (PC1 y PC2 sobre plataformas) y nivel inferior al frente (Recepción y Laptops)
const POS_PC1 = new THREE.Vector3(-1.35, 0.28, -0.25);
const POS_PC2 = new THREE.Vector3(1.35, 0.28, -0.25);
const POS_ROUTER = new THREE.Vector3(0.0, -0.32, 0.78);
const POS_RECEPTION = new THREE.Vector3(-1.75, -0.32, 1.95);
const POS_LAPTOPS = new THREE.Vector3(1.75, -0.32, 1.95);

// Plataformas elevadas bajo PC1 y PC2 para simular el segundo nivel de la maqueta física
function createUpperPlatform(pos) {
  const platHeight = 0.6;
  const platMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.75,
    metalness: 0.15,
    transparent: true,
    opacity: 0.55
  });
  const plat = new THREE.Mesh(new THREE.BoxGeometry(0.95, platHeight, 0.75), platMat);
  plat.position.set(pos.x, pos.y - platHeight / 2, pos.z);
  networkGroup.add(plat);
}

createUpperPlatform(POS_PC1);
createUpperPlatform(POS_PC2);

const pc1 = createDesktopPC('PC1 (192.168.1.10)', POS_PC1, 0x0ea5e9);
const pc2 = createDesktopPC('PC2 (192.168.2.20)', POS_PC2, 0x10b981);
const router = createCenterServersAndRouter(POS_ROUTER);
createLaptopNode('Recepción', POS_RECEPTION);
createLaptopNode('Mesa Laptops', POS_LAPTOPS);

// Cables: cian para la ruta activa (PC1 <-> Router <-> PC2), atenuados para los demás
function createCable(start, end, arcHeight, color, opacity = 1) {
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  mid.y += arcHeight;
  const curve = new THREE.CatmullRomCurve3([start.clone(), mid, end.clone()]);
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: 0x000000,
    roughness: 0.45,
    transparent: opacity < 1,
    opacity
  });
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.018, 8, false), material);
  networkGroup.add(mesh);
  return { mesh, material, curve };
}

const routerTopPos = new THREE.Vector3(POS_ROUTER.x, POS_ROUTER.y + 0.58, POS_ROUTER.z);
const pc1PortPos = new THREE.Vector3(POS_PC1.x, POS_PC1.y + 0.08, POS_PC1.z);
const pc2PortPos = new THREE.Vector3(POS_PC2.x, POS_PC2.y + 0.08, POS_PC2.z);

const cablePC1Router = createCable(pc1PortPos, routerTopPos, 0.12, 0x06b6d4, 1);
const cableRouterPC2 = createCable(routerTopPos, pc2PortPos, 0.12, 0x06b6d4, 1);
const cableReceptionRouter = createCable(
  new THREE.Vector3(POS_RECEPTION.x, POS_RECEPTION.y + 0.05, POS_RECEPTION.z),
  routerTopPos,
  0.08,
  0x475569,
  0.45
);
createCable(
  new THREE.Vector3(POS_LAPTOPS.x, POS_LAPTOPS.y + 0.05, POS_LAPTOPS.z),
  routerTopPos,
  0.08,
  0x475569,
  0.45
);

// Anillo / halo de pulso en la base del dispositivo activo
const deviceHaloMat = new THREE.MeshBasicMaterial({
  color: 0xa855f7,
  transparent: true,
  opacity: 0.75,
  side: THREE.DoubleSide
});
const activeDeviceHalo = new THREE.Mesh(
  new THREE.RingGeometry(0.32, 0.42, 32),
  deviceHaloMat
);
activeDeviceHalo.rotation.x = -Math.PI / 2;
activeDeviceHalo.visible = false;
networkGroup.add(activeDeviceHalo);

/* ============================================================================
 * 5. INDICADORES 3D DE CAPAS OSI (PC1: 7 ↓, ROUTER: 3, PC2: 7 ↑)
 * ============================================================================
 * Las etiquetas se dibujan con el mismo tamaño en pantalla que las etiquetas
 * de los equipos (≈0.9 de ancho) y con separación suficiente para que no se
 * emborronen al reducirse por la distancia de la cámara AR.
 */
const LAYER_LABEL_SCALE = [0.9, 0.17];
const LAYER_STEP_Y = 0.2;

function createLayerStack(anchor, xOffset, layers, headerText) {
  const group = new THREE.Group();
  group.position.set(anchor.x + xOffset, anchor.y + 0.1, anchor.z);
  const sprites = {};

  const header = createTextSprite(headerText, {
    width: 340,
    height: 64,
    fontSize: 30,
    scale: [0.9, 0.17]
  });
  header.position.set(0, layers.length * LAYER_STEP_Y + 0.05, 0);
  group.add(header);

  layers.forEach((layerNum, idx) => {
    const y = (layers.length - 1 - idx) * LAYER_STEP_Y;
    const label = `${layerNum}. ${window.OSI_CONFIG.layerNames[layerNum]}`;
    const sprite = createTextSprite(label, {
      width: 340,
      height: 64,
      fontSize: 30,
      scale: LAYER_LABEL_SCALE
    });
    sprite.position.set(0, y, 0);
    sprite.userData.setStyle('pending');
    group.add(sprite);
    sprites[layerNum] = sprite;
  });

  networkGroup.add(group);
  return { group, sprites };
}

const pc1Stack = createLayerStack(POS_PC1, -0.8, [7, 6, 5, 4, 3, 2, 1], '↓ Encapsulación');
const pc2Stack = createLayerStack(POS_PC2, 0.8, [7, 6, 5, 4, 3, 2, 1], '↑ Desencapsulación');
const routerStack = createLayerStack(
  new THREE.Vector3(POS_ROUTER.x, POS_ROUTER.y + 0.85, POS_ROUTER.z),
  0.85,
  [3, 2, 1],
  '1→2→3→2→1'
);

// Pilas un poco más pequeñas para que no se salgan de la pantalla en AR
[pc1Stack, pc2Stack, routerStack].forEach((stack) => {
  stack.group.scale.setScalar(AR_CONFIG.LAYER_STACK_SCALE);
});

// Calibración física: mide el ancho de la maqueta (sin pilas) en unidades de la imagen
// y lo convierte a la escala que corresponde a MAQUETA_ANCHO_CM / TARJETA_ANCHO_CM.
// Supone que la imagen impresa mide 1 unidad de ancho en MindAR.
function calibrateModelScale() {
  const stacks = [pc1Stack.group, pc2Stack.group, routerStack.group];
  const previousVisibility = stacks.map((g) => g.visible);
  stacks.forEach((g) => (g.visible = false));

  networkGroup.scale.setScalar(1);
  networkGroup.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(networkGroup);
  const widthUnits = box.max.x - box.min.x;

  stacks.forEach((g, i) => (g.visible = previousVisibility[i]));

  if (widthUnits > 0) {
    calibratedScale = (AR_CONFIG.MAQUETA_ANCHO_CM / AR_CONFIG.TARJETA_ANCHO_CM) / widthUnits;
  }
  console.info(
    `[AR] Ancho maqueta: ${widthUnits.toFixed(2)} u | escala calibrada: ${calibratedScale.toFixed(3)}`
  );
  applyNetworkScale();
}
calibrateModelScale();

/* ============================================================================
 * 6. OBJETO DE DATOS 3D Y ANIMADOR DE TRANSMISIÓN POR CABLES
 * ============================================================================ */
const dataPacket = new window.DataPacketVisual(networkGroup);
const txAnimator = new window.NetworkTransmissionAnimator(networkGroup);

/* ============================================================================
 * 7. CONTROLADOR DE SIMULACIÓN (MÁQUINA DE ESTADOS + MODOS + CONTROLES)
 * ============================================================================ */
const sim = {
  state: 'IDLE', // IDLE | PLAYING | PAUSED | COMPLETED
  guidedMode: true, // Modo guiado por defecto
  speed: 1,
  stepIndex: -1, // 0..18
  stepElapsed: 0,
  pausedByMarkerLoss: false,
  audioEnabled: false
};

// Efecto de sonido suave opcional (Web Audio API, sin archivos externos)
let audioCtx = null;
function playStepTone(layerNum) {
  if (!sim.audioEnabled) return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 320 + (layerNum || 1) * 55;
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.15);
  } catch (_) {}
}

function getOriginPos() {
  return window.OSI_CONFIG.originDevice === 'RECEPTION' ? POS_RECEPTION : POS_PC1;
}

function getOriginCable() {
  return window.OSI_CONFIG.originDevice === 'RECEPTION'
    ? cableReceptionRouter
    : cablePC1Router;
}

function updateRouteCableColors() {
  const isRec = window.OSI_CONFIG.originDevice === 'RECEPTION';
  cablePC1Router.material.color.setHex(isRec ? 0x475569 : 0x06b6d4);
  cablePC1Router.material.opacity = isRec ? 0.45 : 1;
  cablePC1Router.material.transparent = isRec;

  cableReceptionRouter.material.color.setHex(isRec ? 0x06b6d4 : 0x475569);
  cableReceptionRouter.material.opacity = isRec ? 1 : 0.45;
  cableReceptionRouter.material.transparent = !isRec;

  const srcPos = getOriginPos();
  pc1Stack.group.position.set(srcPos.x - 0.8, srcPos.y + 0.1, srcPos.z);
}

function updateSummaryModal() {
  const msg = window.OSI_CONFIG.message || 'Hola';
  const isRec = window.OSI_CONFIG.originDevice === 'RECEPTION';
  const srcName = isRec ? 'Recepción' : 'PC1';
  const srcIp = isRec ? '192.168.1.15' : window.OSI_CONFIG.network.pc1.ip;
  const srcMac = isRec ? '02:00:00:00:01:15' : window.OSI_CONFIG.network.pc1.mac;

  document.getElementById('sum-msg-sent').textContent = `"${msg}"`;
  document.getElementById('sum-msg-recv').textContent = `"${msg}"`;
  document.getElementById('sum-route').textContent = `${srcName} → Router → PC2`;
  document.getElementById('sum-ips').textContent = `${srcIp} → ${window.OSI_CONFIG.network.pc2.ip}`;
  document.getElementById('sum-link1-title').textContent = `Enlace 1: ${srcName} → Router (Red 1)`;
  document.getElementById('sum-link1-mac').textContent = srcMac;
}

function getAnchorForDevice(device) {
  if (device === 'PC1') {
    const p = getOriginPos();
    return new THREE.Vector3(p.x, p.y + 0.72, p.z);
  }
  if (device === 'ROUTER') return new THREE.Vector3(POS_ROUTER.x, POS_ROUTER.y + 1.05, POS_ROUTER.z);
  return new THREE.Vector3(POS_PC2.x, POS_PC2.y + 0.72, POS_PC2.z);
}

function getBaseForDevice(device) {
  if (device === 'PC1') return getOriginPos();
  if (device === 'ROUTER') return POS_ROUTER;
  return POS_PC2;
}

function updateLayerIndicators(step) {
  const C = window.OSI_CONFIG.colors;

  // Panel lateral HTML
  osiListItems.forEach((li) => {
    const num = Number(li.dataset.layer);
    const active = step && step.layer === num;
    li.classList.toggle('active', active);
    li.style.setProperty('--layer-color', C[num]);
  });

  // Pilas 3D en PC1, Router y PC2
  [7, 6, 5, 4, 3, 2, 1].forEach((n) => {
    let pc1State = 'pending';
    let pc2State = 'pending';
    if (step) {
      if (step.device === 'PC1') {
        pc1State = step.layer === n ? 'active' : n > step.layer ? 'done' : 'pending';
      } else {
        pc1State = 'done';
      }
      if (step.device === 'PC2') {
        pc2State = step.layer === n ? 'active' : n < step.layer ? 'done' : 'pending';
      }
    }
    pc1Stack.sprites[n].userData.setStyle(pc1State, C[n]);
    pc2Stack.sprites[n].userData.setStyle(pc2State, C[n]);
  });

  [3, 2, 1].forEach((n) => {
    let rState = 'pending';
    if (step && step.device === 'ROUTER') {
      rState = step.layer === n ? 'active' : 'done';
    } else if (step && step.id > 12) {
      rState = 'done';
    }
    routerStack.sprites[n].userData.setStyle(rState, C[n]);
  });
}

function updateOverlayUI(step) {
  const total = window.OSI_STEPS.length;
  const currentNum = step ? step.id : 0;
  progressFill.style.width = `${(currentNum / total) * 100}%`;
  progressLabel.textContent = `Paso ${currentNum} / ${total}`;

  if (!step) return;

  const color = window.OSI_CONFIG.colors[step.layer];
  badgeDevice.textContent = step.deviceLabel || step.device;
  badgePhase.textContent = step.phaseLabel;
  badgeLayer.textContent = `Capa ${step.layer} — ${window.OSI_CONFIG.layerNames[step.layer]}`;
  badgeLayer.style.setProperty('--layer-color', color);

  stepTitleEl.textContent = `${step.id}. ${step.title}`;
  stepDescEl.textContent = step.description;
  stepIoEl.innerHTML = `<span><strong>Entrada:</strong> ${step.input}</span><span><strong>Salida:</strong> ${step.output}</span>`;

  packetStructureEl.innerHTML = step.structure
    .map((part) => `<span class="pkt-block pkt-${part}">${part}</span>`)
    .join('');

  techFieldsEl.innerHTML = step.techFields
    .map(([k, v]) => `<span><strong>${k}:</strong> ${v}</span>`)
    .join('');
}

function updatePlayButtonLabel() {
  if (sim.state === 'PLAYING') {
    btnPlay.textContent = '❚❚ Pausar';
  } else if (sim.state === 'PAUSED') {
    btnPlay.textContent = '▶ Continuar';
  } else {
    btnPlay.textContent = '▶ Iniciar';
  }
}

function goToStep(index, autoPlay = true) {
  const clamped = Math.max(0, Math.min(window.OSI_STEPS.length - 1, index));
  sim.stepIndex = clamped;
  sim.stepElapsed = 0;
  sim.state = autoPlay ? 'PLAYING' : 'PAUSED';
  summaryModal.classList.add('hidden');

  const step = window.OSI_STEPS[sim.stepIndex];
  playStepTone(step.layer);
  updateOverlayUI(step);
  updateLayerIndicators(step);
  updatePlayButtonLabel();
}

function resetSimulation() {
  sim.state = 'IDLE';
  sim.stepIndex = -1;
  sim.stepElapsed = 0;
  sim.pausedByMarkerLoss = false;
  dataPacket.hide();
  txAnimator.hide();
  activeDeviceHalo.visible = false;
  summaryModal.classList.add('hidden');

  cablePC1Router.material.emissive.setHex(0x000000);
  cableReceptionRouter.material.emissive.setHex(0x000000);
  cableRouterPC2.material.emissive.setHex(0x000000);
  router.routerMat.emissive.setHex(0x0f172a);
  pc1.screenMat.emissiveIntensity = 0.55;
  pc2.screenMat.emissiveIntensity = 0.55;

  updateLayerIndicators(null);
  updateOverlayUI(null);
  stepTitleEl.textContent = 'Presiona "Iniciar" para comenzar el viaje de "Hola"';
  stepDescEl.textContent =
    'Observa paso a paso cómo se encapsula, enruta y desencapsula un mensaje entre PC1 y PC2.';
  stepIoEl.innerHTML = '';
  packetStructureEl.innerHTML = '<span class="pkt-block pkt-DATOS">DATOS</span>';
  techFieldsEl.innerHTML = '';
  updatePlayButtonLabel();
}

// Eventos de botones de simulación
btnPlay.addEventListener('click', () => {
  if (sim.state === 'IDLE' || sim.state === 'COMPLETED') {
    goToStep(0, true);
  } else if (sim.state === 'PLAYING') {
    sim.state = 'PAUSED';
    updatePlayButtonLabel();
  } else if (sim.state === 'PAUSED') {
    // Si estaba pausado al final de un paso en modo guiado, avanza al siguiente
    const current = window.OSI_STEPS[sim.stepIndex];
    if (sim.guidedMode && current && sim.stepElapsed >= current.duration) {
      if (sim.stepIndex < window.OSI_STEPS.length - 1) {
        goToStep(sim.stepIndex + 1, true);
        return;
      }
    }
    sim.state = 'PLAYING';
    updatePlayButtonLabel();
  }
});

btnNext.addEventListener('click', () => {
  if (sim.stepIndex < window.OSI_STEPS.length - 1) {
    goToStep(sim.stepIndex + 1, true);
  }
});

btnPrev.addEventListener('click', () => {
  if (sim.stepIndex > 0) {
    goToStep(sim.stepIndex - 1, true);
  }
});

btnReset.addEventListener('click', resetSimulation);
btnCloseSummary.addEventListener('click', () => summaryModal.classList.add('hidden'));
btnRepeatSummary.addEventListener('click', () => goToStep(0, true));

btnMode.addEventListener('click', () => {
  sim.guidedMode = !sim.guidedMode;
  btnMode.textContent = sim.guidedMode ? 'Modo: Guiado' : 'Modo: Automático';
  btnMode.classList.toggle('active-mode', sim.guidedMode);
});

speedSelect.addEventListener('change', () => {
  sim.speed = parseFloat(speedSelect.value);
});

if (msgInput) {
  msgInput.addEventListener('input', () => {
    window.updateOSIMessage(msgInput.value);
    if (sim.stepIndex >= 0) {
      updateOverlayUI(window.OSI_STEPS[sim.stepIndex]);
    }
  });
}

if (routeSelect) {
  routeSelect.addEventListener('change', () => {
    window.OSI_CONFIG.originDevice = routeSelect.value;
    window.buildOSISteps();
    updateRouteCableColors();
    resetSimulation();
  });
}

if (btnAudio) {
  btnAudio.addEventListener('click', () => {
    sim.audioEnabled = !sim.audioEnabled;
    btnAudio.textContent = sim.audioEnabled ? 'Audio: ON' : 'Audio: OFF';
    btnAudio.classList.toggle('active-mode', sim.audioEnabled);
    if (sim.audioEnabled) playStepTone(5);
  });
}

// Alternar entre cámara MindAR y Vista 3D sin cámara
function setViewMode(preview) {
  isPreviewMode = preview;
  const videos = arContainer.querySelectorAll('video');

  if (isPreviewMode) {
    previewRoot.add(networkGroup);
    networkGroup.position.set(0, 0, 0);
    networkGroup.rotation.set(0, 0, 0);
    networkGroup.scale.setScalar(0.9);
    previewRoot.visible = true;
    smoothedGroup.visible = false;
    videos.forEach((v) => (v.style.display = 'none'));

    document.body.classList.add('preview-3d');
    scene.background = new THREE.Color(0x0d1117);
    renderer.setClearColor(0x0d1117, 1);
    renderer.setSize(window.innerWidth, window.innerHeight);

    previewCamera.aspect = window.innerWidth / window.innerHeight;
    previewCamera.updateProjectionMatrix();
    orbitControls.enabled = true;

    markerBadge.textContent = 'Vista 3D (Sin cámara)';
    markerBadge.classList.remove('searching');
    markerBadge.classList.add('found');
    btnToggleView.textContent = 'Volver a cámara AR';
    btnToggleView.classList.add('active-mode');
  } else {
    arOrientationGroup.add(networkGroup);
    networkGroup.position.set(0, 0, 0);
    networkGroup.rotation.set(0, 0, 0);
    applyNetworkScale();
    previewRoot.visible = false;
    videos.forEach((v) => (v.style.display = ''));

    document.body.classList.remove('preview-3d');
    scene.background = null;
    renderer.setClearColor(0x000000, 0);
    orbitControls.enabled = false;

    btnToggleView.textContent = 'Vista 3D (Sin cámara)';
    btnToggleView.classList.remove('active-mode');
  }
}

btnToggleView.addEventListener('click', () => setViewMode(!isPreviewMode));

if (btnLockAr) {
  btnLockAr.addEventListener('click', () => {
    if (!hasSeenMarkerOnce && !isModelLocked) return;
    isModelLocked = !isModelLocked;
    btnLockAr.classList.toggle('active-mode', isModelLocked);
    btnLockAr.title = isModelLocked ? 'Desfijar modelo' : 'Fijar modelo en AR';
  });
}

/* ============================================================================
 * 8. LOOP PRINCIPAL DE RENDER Y ANIMACIÓN
 * ============================================================================ */
const clock = new THREE.Clock();

function animate() {
  const delta = Math.min(clock.getDelta(), 0.1);
  const elapsed = clock.getElapsedTime();

  // Tracking MindAR suavizado + persistencia de 2s + opción Fijar modelo
  if (isPreviewMode) {
    orbitControls.update();
    if (sim.pausedByMarkerLoss) {
      sim.pausedByMarkerLoss = false;
      sim.state = 'PLAYING';
      updatePlayButtonLabel();
    }
  } else {
    const now = performance.now();

    if (isModelLocked && hasSeenMarkerOnce) {
      smoothedGroup.visible = true;
      markerBadge.textContent = 'Modelo fijado 📌';
      markerBadge.classList.remove('searching');
      markerBadge.classList.add('found');
      if (sim.pausedByMarkerLoss) {
        sim.pausedByMarkerLoss = false;
        sim.state = 'PLAYING';
        updatePlayButtonLabel();
      }
    } else if (isTargetFound) {
      lastMarkerSeenTime = now;
      anchor.group.updateMatrixWorld(true);
      anchor.group.matrixWorld.decompose(_targetPos, _targetQuat, _targetScale);

      if (!hasSeenMarkerOnce) {
        smoothedGroup.position.copy(_targetPos);
        smoothedGroup.quaternion.copy(_targetQuat);
        smoothedGroup.scale.copy(_targetScale);
        hasSeenMarkerOnce = true;
      } else {
        smoothedGroup.position.lerp(_targetPos, 0.35);
        smoothedGroup.quaternion.slerp(_targetQuat, 0.35);
        smoothedGroup.scale.lerp(_targetScale, 0.35);
      }
      smoothedGroup.visible = true;

      markerBadge.textContent = 'Imagen detectada ✓';
      markerBadge.classList.remove('searching');
      markerBadge.classList.add('found');
      if (sim.pausedByMarkerLoss) {
        sim.pausedByMarkerLoss = false;
        sim.state = 'PLAYING';
        updatePlayButtonLabel();
      }
    } else if (hasSeenMarkerOnce && now - lastMarkerSeenTime < MARKER_GRACE_MS) {
      smoothedGroup.visible = true;
      markerBadge.textContent = 'Estabilizando...';
      markerBadge.classList.remove('searching');
      markerBadge.classList.add('found');
    } else {
      smoothedGroup.visible = false;
      markerBadge.textContent = 'Apunta a la imagen AR...';
      markerBadge.classList.remove('found');
      markerBadge.classList.add('searching');
      if (AR_CONFIG.PAUSE_ON_MARKER_LOSS && sim.state === 'PLAYING') {
        sim.state = 'PAUSED';
        sim.pausedByMarkerLoss = true;
        updatePlayButtonLabel();
      }
    }
  }

  // Parpadeo de LEDs del Router
  const activeStep = sim.stepIndex >= 0 ? window.OSI_STEPS[sim.stepIndex] : null;
  const routerBusy = activeStep && activeStep.device === 'ROUTER';
  router.leds.forEach((led) => {
    const pulse = 0.45 + 0.55 * Math.sin(elapsed * (routerBusy ? 10 : 3.2) + led.phase);
    led.mat.emissiveIntensity = pulse * (routerBusy ? 1.8 : 1.0);
  });

  // Flujo constante de partículas sutiles en los cables de la ruta activa
  const originCable = getOriginCable();
  const isTxStep =
    activeStep &&
    (activeStep.animType === 'tx_pc1_to_router' ||
      activeStep.animType === 'tx_router_to_pc2');
  txAnimator.updateAmbient(originCable.curve, cableRouterPC2.curve, elapsed, isTxStep);

  // Actualización de la simulación OSI
  if (activeStep) {
    if (sim.state === 'PLAYING') {
      sim.stepElapsed += delta * sim.speed;
    }
    const progress = Math.min(1, sim.stepElapsed / activeStep.duration);

    // Resaltado de dispositivos y cables activos
    pc1.screenMat.emissiveIntensity = activeStep.device === 'PC1' ? 1.4 : 0.45;
    pc2.screenMat.emissiveIntensity = activeStep.device === 'PC2' ? 1.4 : 0.45;
    router.routerMat.emissive.setHex(routerBusy ? 0x06b6d4 : 0x0f172a);
    router.routerMat.emissiveIntensity = routerBusy ? 0.75 : 0.25;

    // Halo pulsante en la base del dispositivo activo con el color de la capa OSI
    const basePos = getBaseForDevice(activeStep.device);
    activeDeviceHalo.visible = true;
    activeDeviceHalo.position.set(basePos.x, basePos.y + 0.02, basePos.z);
    deviceHaloMat.color.set(window.OSI_CONFIG.colors[activeStep.layer]);
    const haloScale = 1 + 0.16 * Math.sin(elapsed * 5);
    activeDeviceHalo.scale.setScalar(haloScale);

    cablePC1Router.material.emissive.setHex(0x000000);
    cableReceptionRouter.material.emissive.setHex(0x000000);
    if (activeStep.animType === 'tx_pc1_to_router') {
      originCable.material.emissive.setHex(0x06b6d4);
      originCable.material.emissiveIntensity = 0.85;
    }
    cableRouterPC2.material.emissive.setHex(
      activeStep.animType === 'tx_router_to_pc2' ? 0x06b6d4 : 0x000000
    );
    cableRouterPC2.material.emissiveIntensity = 0.85;

    // Posición y transformación del paquete 3D
    dataPacket.setPosition(getAnchorForDevice(activeStep.device));
    dataPacket.applyStep(activeStep, progress, elapsed);

    // Pulsos físicos por cable (esferas en origen -> Router, pirámides en Router -> PC2)
    if (activeStep.animType === 'tx_pc1_to_router') {
      txAnimator.updateOnCurve(originCable.curve, progress, 'sphere');
    } else if (activeStep.animType === 'tx_router_to_pc2') {
      txAnimator.updateOnCurve(cableRouterPC2.curve, progress, 'pyramid');
    } else {
      txAnimator.hide();
    }

    // Fin del paso actual
    if (sim.state === 'PLAYING' && sim.stepElapsed >= activeStep.duration) {
      if (sim.stepIndex === window.OSI_STEPS.length - 1) {
        sim.state = 'COMPLETED';
        updatePlayButtonLabel();
        updateSummaryModal();
        summaryModal.classList.remove('hidden');
      } else if (sim.guidedMode) {
        sim.state = 'PAUSED';
        updatePlayButtonLabel();
      } else {
        goToStep(sim.stepIndex + 1, true);
      }
    }
  }

  renderer.render(scene, isPreviewMode ? previewCamera : camera);
}

// Inicio de MindAR (si no hay cámara en PC, cambia automáticamente a Vista 3D)
(async () => {
  try {
    await mindarThree.start();
    markerBadge.textContent = 'Apunta a la imagen AR...';
    renderer.setAnimationLoop(animate);
  } catch (err) {
    console.warn('[MindAR] No se pudo iniciar la cámara; activando Vista 3D:', err);
    setViewMode(true);
    renderer.setAnimationLoop(animate);
  }
})();
