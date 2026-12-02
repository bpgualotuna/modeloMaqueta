import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ARButton } from 'three/addons/webxr/ARButton.js';

/* ============================================================================
 * 1. CONFIGURACIÓN DE LAS 7 CAPAS DEL MODELO OSI
 * ============================================================================
 * Definimos las capas de arriba (Capa 7) hacia abajo (Capa 1), junto con un
 * color distintivo y una breve descripción didáctica para mostrar en pantalla.
 */
const OSI_LAYERS = [
  {
    id: 'Aplicacion',
    label: '7. Aplicación',
    color: '#ef4444',
    descOrigen: 'PC1 crea el mensaje en la aplicación (ej. navegador o chat).',
    descDestino: 'PC2 entrega el mensaje final a la aplicación del usuario.'
  },
  {
    id: 'Presentacion',
    label: '6. Presentación',
    color: '#f97316',
    descOrigen: 'PC1 codifica, comprime y cifra los datos del mensaje.',
    descDestino: 'PC2 descifra y decodifica los datos recibidos.'
  },
  {
    id: 'Sesion',
    label: '5. Sesión',
    color: '#eab308',
    descOrigen: 'PC1 establece y coordina la sesión de comunicación.',
    descDestino: 'PC2 valida la sesión activa y sincroniza la recepción.'
  },
  {
    id: 'Transporte',
    label: '4. Transporte',
    color: '#22c55e',
    descOrigen: 'PC1 segmenta los datos y agrega puertos TCP/UDP.',
    descDestino: 'PC2 reensambla los segmentos y verifica integridad.'
  },
  {
    id: 'Red',
    label: '3. Red',
    color: '#06b6d4',
    descOrigen: 'PC1 agrega direcciones IP de origen y destino (paquete).',
    descDestino: 'PC2 revisa la dirección IP y acepta el paquete.'
  },
  {
    id: 'Enlace',
    label: '2. Enlace',
    color: '#3b82f6',
    descOrigen: 'PC1 encapsula el paquete en una trama con direcciones MAC.',
    descDestino: 'PC2 verifica la trama MAC y extrae el paquete.'
  },
  {
    id: 'Fisica',
    label: '1. Física',
    color: '#a855f7',
    descOrigen: 'PC1 convierte los bits en señales eléctricas/ópticas por el cable.',
    descDestino: 'PC2 recibe las señales físicas del cable y recupera los bits.'
  }
];

/* ============================================================================
 * 2. REFERENCIAS AL DOM (INTERFAZ)
 * ============================================================================ */
const container = document.getElementById('canvas-container');
const uiOverlay = document.getElementById('ui-overlay');
const btnAnimate = document.getElementById('btn-animate');
const statusText = document.getElementById('status-text');
const successBanner = document.getElementById('success-banner');
const osiListItems = Array.from(document.querySelectorAll('#osi-list li'));

/* ============================================================================
 * 3. ESCENA, CÁMARA, RENDERER Y CONTROLES
 * ============================================================================ */
const scene = new THREE.Scene();
const DEFAULT_BG_COLOR = new THREE.Color(0x0d1117);
scene.background = DEFAULT_BG_COLOR;

const camera = new THREE.PerspectiveCamera(
  55,
  window.innerWidth / window.innerHeight,
  0.05,
  50
);
camera.position.set(0, 2.25, 3.35);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Activamos soporte WebXR y usamos espacio de referencia 'local' (más compatible en Android Chrome)
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local');
container.appendChild(renderer.domElement);

// Controles orbitales para explorar la maqueta fuera de AR (PC o celular)
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 0.35, 0);
controls.maxPolarAngle = Math.PI / 2 - 0.05;
controls.minDistance = 1.4;
controls.maxDistance = 7;

// Luces ambientales y direccionales para buena visibilidad en 3D y AR
const ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
scene.add(ambientLight);

const hemisphereLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.55);
scene.add(hemisphereLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 1.35);
directionalLight.position.set(3, 5, 3);
directionalLight.castShadow = true;
directionalLight.shadow.mapSize.set(1024, 1024);
scene.add(directionalLight);

/* ============================================================================
 * 4. GRUPO PRINCIPAL DE LA MAQUETA (PARA ESCALAR FÁCILMENTE EN MODO AR)
 * ============================================================================ */
const networkGroup = new THREE.Group();
scene.add(networkGroup);

// Base física de la maqueta
function createMaquetaBase() {
  const baseGroup = new THREE.Group();

  const boardGeo = new THREE.BoxGeometry(4.2, 0.08, 2.6);
  const boardMat = new THREE.MeshStandardMaterial({
    color: 0x161b22,
    roughness: 0.85,
    metalness: 0.1
  });
  const board = new THREE.Mesh(boardGeo, boardMat);
  board.position.y = -0.04;
  board.receiveShadow = true;
  baseGroup.add(board);

  // Cuadrícula sutil sobre la base
  const grid = new THREE.GridHelper(4.0, 20, 0x334155, 0x1e293b);
  grid.position.y = 0.002;
  grid.scale.z = 2.4 / 4.0;
  baseGroup.add(grid);

  return baseGroup;
}

networkGroup.add(createMaquetaBase());

/* ============================================================================
 * 5. UTILIDAD PARA CREAR ETIQUETAS 3D (SPRITES CON CANVAS)
 * ============================================================================ */
function createTextSprite(text, options = {}) {
  const {
    bgColor = 'rgba(15, 23, 42, 0.85)',
    borderColor = 'rgba(148, 163, 184, 0.6)',
    textColor = '#f8fafc',
    fontSize = 34,
    width = 360,
    height = 84,
    scale = [0.65, 0.15]
  } = options;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  function draw(currentBg, currentBorder, currentTextColor) {
    ctx.clearRect(0, 0, width, height);

    // Fondo redondeado
    const r = 16;
    ctx.fillStyle = currentBg;
    ctx.beginPath();
    ctx.roundRect(4, 4, width - 8, height - 8, r);
    ctx.fill();

    // Borde
    ctx.lineWidth = 4;
    ctx.strokeStyle = currentBorder;
    ctx.stroke();

    // Texto centrado
    ctx.fillStyle = currentTextColor;
    ctx.font = `bold ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height / 2 + 1);
  }

  draw(bgColor, borderColor, textColor);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(scale[0], scale[1], 1);

  // Guardamos un helper para cambiar el estilo cuando la capa se ilumina
  sprite.userData.setHighlight = (active, accentColor = '#38bdf8') => {
    if (active) {
      draw(accentColor, '#ffffff', '#0b1120');
    } else {
      draw('rgba(15, 23, 42, 0.72)', 'rgba(148, 163, 184, 0.4)', '#cbd5e1');
    }
    texture.needsUpdate = true;
  };

  return sprite;
}

/* ============================================================================
 * 6. CONSTRUCCIÓN DE LOS EQUIPOS DE RED (GEOMETRÍAS BÁSICAS)
 * ============================================================================ */

// 6.1 Computadora de escritorio (torre + monitor + teclado)
function createDesktopPC(name, position, screenColor = 0x1d4ed8) {
  const pcGroup = new THREE.Group();
  pcGroup.position.copy(position);

  const darkCaseMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.6,
    metalness: 0.3
  });

  // Torre
  const tower = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.38, 0.34),
    darkCaseMat
  );
  tower.position.set(0.24, 0.19, 0);
  tower.castShadow = true;
  pcGroup.add(tower);

  // LED de encendido en la torre
  const powerLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.015, 0.01),
    new THREE.MeshBasicMaterial({ color: 0x22c55e })
  );
  powerLed.position.set(0.24, 0.31, 0.172);
  pcGroup.add(powerLed);

  // Base y soporte del monitor
  const standBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.02, 0.14),
    darkCaseMat
  );
  standBase.position.set(-0.08, 0.01, -0.02);
  pcGroup.add(standBase);

  const standNeck = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.12, 0.04),
    darkCaseMat
  );
  standNeck.position.set(-0.08, 0.07, -0.04);
  pcGroup.add(standNeck);

  // Marco del monitor
  const monitorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.24, 0.03),
    darkCaseMat
  );
  monitorFrame.position.set(-0.08, 0.23, -0.02);
  monitorFrame.castShadow = true;
  pcGroup.add(monitorFrame);

  // Pantalla del monitor
  const screenMat = new THREE.MeshStandardMaterial({
    color: screenColor,
    emissive: screenColor,
    emissiveIntensity: 0.45,
    roughness: 0.2
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.2), screenMat);
  screen.position.set(-0.08, 0.23, -0.004);
  pcGroup.add(screen);

  // Teclado simple
  const keyboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.02, 0.11),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
  );
  keyboard.position.set(-0.08, 0.01, 0.16);
  keyboard.castShadow = true;
  pcGroup.add(keyboard);

  // Etiqueta del equipo
  const label = createTextSprite(name, {
    width: 320,
    height: 76,
    fontSize: 32,
    scale: [0.55, 0.13]
  });
  label.position.set(0.04, 0.52, 0);
  pcGroup.add(label);

  networkGroup.add(pcGroup);
  return { group: pcGroup, screenMat };
}

// 6.2 Router / Switch central con LEDs parpadeantes
function createRouter(position) {
  const routerGroup = new THREE.Group();
  routerGroup.position.copy(position);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e40af,
    emissive: 0x0f172a,
    emissiveIntensity: 0.2,
    roughness: 0.4,
    metalness: 0.45
  });

  // Caja rectangular ancha
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.34), bodyMat);
  body.position.y = 0.07;
  body.castShadow = true;
  routerGroup.add(body);

  // Antenas laterales simples
  const antennaMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
  [-0.26, 0.26].forEach((x) => {
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.014, 0.26, 8),
      antennaMat
    );
    antenna.position.set(x, 0.24, -0.1);
    routerGroup.add(antenna);
  });

  // Luces LED frontales que parpadean suavemente
  const leds = [];
  const ledColors = [0x22c55e, 0x38bdf8, 0x22c55e, 0xfacc15, 0x38bdf8];
  ledColors.forEach((color, idx) => {
    const ledMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.8
    });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), ledMat);
    led.position.set(-0.2 + idx * 0.1, 0.08, 0.175);
    routerGroup.add(led);
    leds.push({ mesh: led, mat: ledMat, phase: idx * 1.1 });
  });

  // Etiqueta del router
  const label = createTextSprite('Router / Switch', {
    width: 380,
    height: 76,
    fontSize: 32,
    scale: [0.64, 0.13]
  });
  label.position.set(0, 0.44, 0);
  routerGroup.add(label);

  networkGroup.add(routerGroup);
  return { group: routerGroup, bodyMat, leds };
}

// 6.3 Servidor (rack vertical con unidades apiladas)
function createServer(position) {
  const serverGroup = new THREE.Group();
  serverGroup.position.copy(position);

  const rackFrameMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.5,
    metalness: 0.5
  });

  // Estructura principal del rack
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.78, 0.42),
    rackFrameMat
  );
  frame.position.y = 0.39;
  frame.castShadow = true;
  serverGroup.add(frame);

  // 3 unidades apiladas con LEDs de estado
  const unitMat = new THREE.MeshStandardMaterial({
    color: 0x374151,
    roughness: 0.45,
    metalness: 0.4
  });

  for (let i = 0; i < 3; i++) {
    const unit = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.17, 0.04),
      unitMat
    );
    unit.position.set(0, 0.17 + i * 0.22, 0.2);
    serverGroup.add(unit);

    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.02, 0.01),
      new THREE.MeshBasicMaterial({ color: i === 1 ? 0x38bdf8 : 0x22c55e })
    );
    led.position.set(0.12, 0.17 + i * 0.22, 0.225);
    serverGroup.add(led);
  }

  // Etiqueta del servidor
  const label = createTextSprite('Servidor', {
    width: 280,
    height: 76,
    fontSize: 32,
    scale: [0.48, 0.13]
  });
  label.position.set(0, 0.94, 0);
  serverGroup.add(label);

  networkGroup.add(serverGroup);
  return { group: serverGroup };
}

// Posiciones de los equipos en la maqueta
const POS_PC1 = new THREE.Vector3(-1.45, 0, 0.65);
const POS_PC3 = new THREE.Vector3(-0.45, 0, 0.92);
const POS_PC2 = new THREE.Vector3(1.45, 0, 0.65);
const POS_ROUTER = new THREE.Vector3(0, 0, -0.15);
const POS_SERVER = new THREE.Vector3(0.65, 0, -0.95);

const pc1 = createDesktopPC('PC1 (Origen)', POS_PC1, 0x0ea5e9);
const pc3 = createDesktopPC('PC3', POS_PC3, 0x475569);
const pc2 = createDesktopPC('PC2 (Destino)', POS_PC2, 0x10b981);
const router = createRouter(POS_ROUTER);
createServer(POS_SERVER);

/* ============================================================================
 * 7. CABLES / CONEXIONES ENTRE EQUIPOS (TubeGeometry)
 * ============================================================================ */
function createCable(start, end, midHeight = 0.06, color = 0x64748b) {
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  mid.y = midHeight;

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(start.x, 0.05, start.z),
    mid,
    new THREE.Vector3(end.x, 0.05, end.z)
  ]);

  const geometry = new THREE.TubeGeometry(curve, 32, 0.016, 8, false);
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: 0x000000,
    roughness: 0.5,
    metalness: 0.2
  });

  const mesh = new THREE.Mesh(geometry, material);
  networkGroup.add(mesh);

  return { mesh, material, curve };
}

const cablePC1Router = createCable(POS_PC1, POS_ROUTER, 0.05, 0x38bdf8);
createCable(POS_PC3, POS_ROUTER, 0.04, 0x64748b);
const cableRouterPC2 = createCable(POS_ROUTER, POS_PC2, 0.05, 0x38bdf8);
createCable(POS_ROUTER, POS_SERVER, 0.04, 0x64748b);

/* ============================================================================
 * 8. PILAS DE ETIQUETAS 3D DE LAS CAPAS OSI (PC1, ROUTER Y PC2)
 * ============================================================================
 * Creamos una torre vertical de las 7 capas junto a PC1 (bajada) y junto a PC2
 * (subida), además de un indicador de capas Red y Enlace sobre el Router.
 */
function createOSIStack(anchorPosition, xOffset = 0) {
  const stackGroup = new THREE.Group();
  stackGroup.position.set(anchorPosition.x + xOffset, 0.16, anchorPosition.z);
  stackGroup.visible = false;

  const spritesByLayer = {};
  const stepY = 0.145;

  // OSI_LAYERS[0] es Aplicación (arriba) y OSI_LAYERS[6] es Física (abajo)
  OSI_LAYERS.forEach((layer, index) => {
    const y = (OSI_LAYERS.length - 1 - index) * stepY;
    const sprite = createTextSprite(layer.label, {
      width: 340,
      height: 68,
      fontSize: 30,
      scale: [0.46, 0.095]
    });
    sprite.position.set(0, y, 0);
    sprite.userData.setHighlight(false);
    stackGroup.add(sprite);

    spritesByLayer[layer.id] = {
      sprite,
      worldLocalY: 0.16 + y,
      color: layer.color
    };
  });

  networkGroup.add(stackGroup);
  return { group: stackGroup, spritesByLayer };
}

const pc1Stack = createOSIStack(POS_PC1, -0.45);
const pc2Stack = createOSIStack(POS_PC2, 0.45);

// Indicador de capas que procesa el Router (Capa 3 Red y Capa 2 Enlace)
const routerOsiGroup = new THREE.Group();
routerOsiGroup.position.set(POS_ROUTER.x, 0.62, POS_ROUTER.z);
routerOsiGroup.visible = false;

const routerLayerRed = createTextSprite('3. Red (IP)', {
  width: 300,
  height: 68,
  fontSize: 30,
  scale: [0.46, 0.1]
});
routerLayerRed.position.set(0, 0.14, 0);
routerLayerRed.userData.setHighlight(false);

const routerLayerEnlace = createTextSprite('2. Enlace (MAC)', {
  width: 320,
  height: 68,
  fontSize: 30,
  scale: [0.48, 0.1]
});
routerLayerEnlace.position.set(0, 0, 0);
routerLayerEnlace.userData.setHighlight(false);

routerOsiGroup.add(routerLayerRed, routerLayerEnlace);
networkGroup.add(routerOsiGroup);

/* ============================================================================
 * 9. PAQUETE DE DATOS (ESFERA BRILLANTE + EFECTO GLOW)
 * ============================================================================ */
const packetGroup = new THREE.Group();
packetGroup.visible = false;

const packetCoreMat = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x38bdf8,
  emissiveIntensity: 1.6,
  roughness: 0.15,
  metalness: 0.1
});
const packetCore = new THREE.Mesh(
  new THREE.SphereGeometry(0.065, 24, 24),
  packetCoreMat
);
packetGroup.add(packetCore);

// Halo exterior semitransparente para el efecto glow
const packetGlowMat = new THREE.MeshBasicMaterial({
  color: 0x7dd3fc,
  transparent: true,
  opacity: 0.38,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
const packetGlow = new THREE.Mesh(
  new THREE.SphereGeometry(0.115, 24, 24),
  packetGlowMat
);
packetGroup.add(packetGlow);

// Luz puntual suave que acompaña al paquete
const packetLight = new THREE.PointLight(0x38bdf8, 1.2, 1.4);
packetGroup.add(packetLight);

networkGroup.add(packetGroup);

function setPacketColor(hexColor) {
  packetCoreMat.color.set(hexColor);
  packetCoreMat.emissive.set(hexColor);
  packetGlowMat.color.set(hexColor);
  packetLight.color.set(hexColor);
}

/* ============================================================================
 * 10. TIMELINE / MÁQUINA DE ESTADOS DE LA ANIMACIÓN OSI
 * ============================================================================
 * Cada paso tiene:
 * - type: qué ocurre visualmente
 * - duration: duración en segundos (pausada para que se entienda en clase)
 * - layerId: capa OSI activa en ese momento (si aplica)
 * - message: texto explicativo en la parte superior
 */
const TIMELINE_STEPS = [
  {
    type: 'spawn',
    duration: 1.0,
    layerId: 'Aplicacion',
    message: 'Inicio: PC1 genera un mensaje para enviarlo a PC2.'
  },
  // Bajada de capas en origen (PC1): Aplicación -> Física
  ...OSI_LAYERS.map((layer) => ({
    type: 'pc1_down',
    duration: 1.15,
    layerId: layer.id,
    color: layer.color,
    message: `PC1 (Bajada) - ${layer.label}: ${layer.descOrigen}`
  })),
  // Viaje por el cable PC1 -> Router
  {
    type: 'travel_to_router',
    duration: 2.1,
    layerId: 'Fisica',
    color: '#a855f7',
    message: 'Transmisión física: el paquete viaja por el cable hacia el Router.'
  },
  // Procesamiento en el Router: Enlace y Red
  {
    type: 'router_enlace',
    duration: 1.35,
    layerId: 'Enlace',
    color: '#3b82f6',
    message: 'Router - 2. Enlace: recibe la trama y verifica la dirección MAC.'
  },
  {
    type: 'router_red',
    duration: 1.35,
    layerId: 'Red',
    color: '#06b6d4',
    message: 'Router - 3. Red: analiza la IP destino y enruta hacia PC2.'
  },
  // Viaje por el cable Router -> PC2
  {
    type: 'travel_to_pc2',
    duration: 2.1,
    layerId: 'Fisica',
    color: '#a855f7',
    message: 'Transmisión física: el paquete viaja desde el Router hasta PC2.'
  },
  // Subida de capas en destino (PC2): Física -> Aplicación
  ...[...OSI_LAYERS].reverse().map((layer) => ({
    type: 'pc2_up',
    duration: 1.15,
    layerId: layer.id,
    color: layer.color,
    message: `PC2 (Subida) - ${layer.label}: ${layer.descDestino}`
  })),
  // Estado final
  {
    type: 'done',
    duration: 0.1,
    layerId: 'Aplicacion',
    color: '#22c55e',
    message: 'Proceso completado: PC2 recibió y procesó el mensaje.'
  }
];

const animState = {
  running: false,
  completed: false,
  stepIndex: 0,
  stepElapsed: 0
};

// Resalta la capa activa en el panel HTML
function highlightHudLayer(layerId) {
  osiListItems.forEach((item) => {
    item.classList.toggle('active', item.dataset.layer === layerId);
  });
}

// Apaga todos los resaltados 3D antes de activar el paso actual
function clear3DHighlights() {
  Object.values(pc1Stack.spritesByLayer).forEach((entry) =>
    entry.sprite.userData.setHighlight(false)
  );
  Object.values(pc2Stack.spritesByLayer).forEach((entry) =>
    entry.sprite.userData.setHighlight(false)
  );
  routerLayerRed.userData.setHighlight(false);
  routerLayerEnlace.userData.setHighlight(false);

  router.bodyMat.emissive.setHex(0x0f172a);
  router.bodyMat.emissiveIntensity = 0.2;
  cablePC1Router.material.emissive.setHex(0x000000);
  cableRouterPC2.material.emissive.setHex(0x000000);
}

// Inicia o reinicia la animación desde el paso 0
function startAnimation() {
  animState.running = true;
  animState.completed = false;
  animState.stepIndex = 0;
  animState.stepElapsed = 0;

  packetGroup.visible = true;
  pc1Stack.group.visible = true;
  pc2Stack.group.visible = false;
  routerOsiGroup.visible = false;

  successBanner.classList.add('hidden');
  btnAnimate.textContent = 'Reiniciar animación';

  applyStepVisuals(TIMELINE_STEPS[0], 0);
}

// Aplica los cambios visuales correspondientes al paso actual y su progreso (0..1)
function applyStepVisuals(step, progress) {
  statusText.textContent = step.message;
  highlightHudLayer(step.layerId);
  clear3DHighlights();

  if (step.color) {
    setPacketColor(step.color);
  }

  switch (step.type) {
    case 'spawn': {
      pc1Stack.group.visible = true;
      const topY = pc1Stack.spritesByLayer.Aplicacion.worldLocalY;
      packetGroup.position.set(POS_PC1.x, topY + 0.08, POS_PC1.z);
      break;
    }

    case 'pc1_down': {
      pc1Stack.group.visible = true;
      pc2Stack.group.visible = false;
      routerOsiGroup.visible = false;

      const entry = pc1Stack.spritesByLayer[step.layerId];
      entry.sprite.userData.setHighlight(true, entry.color);

      // El paquete baja suavemente a la altura de la capa actual junto a PC1
      const targetPos = new THREE.Vector3(
        POS_PC1.x - 0.14,
        entry.worldLocalY,
        POS_PC1.z + 0.12
      );
      packetGroup.position.lerp(targetPos, Math.min(1, progress * 3 + 0.2));
      break;
    }

    case 'travel_to_router': {
      pc1Stack.group.visible = false;
      routerOsiGroup.visible = false;

      cablePC1Router.material.emissive.setHex(0x38bdf8);
      cablePC1Router.material.emissiveIntensity = 0.6;

      // Posición a lo largo de la curva del cable PC1 -> Router
      const point = cablePC1Router.curve.getPoint(progress);
      packetGroup.position.set(point.x, point.y + 0.07, point.z);
      break;
    }

    case 'router_enlace': {
      routerOsiGroup.visible = true;
      routerLayerEnlace.userData.setHighlight(true, '#3b82f6');
      router.bodyMat.emissive.setHex(0x2563eb);
      router.bodyMat.emissiveIntensity = 0.7;

      packetGroup.position.set(POS_ROUTER.x, 0.3, POS_ROUTER.z);
      break;
    }

    case 'router_red': {
      routerOsiGroup.visible = true;
      routerLayerRed.userData.setHighlight(true, '#06b6d4');
      router.bodyMat.emissive.setHex(0x06b6d4);
      router.bodyMat.emissiveIntensity = 0.75;

      packetGroup.position.set(POS_ROUTER.x, 0.36, POS_ROUTER.z);
      break;
    }

    case 'travel_to_pc2': {
      routerOsiGroup.visible = false;
      pc2Stack.group.visible = false;

      cableRouterPC2.material.emissive.setHex(0x38bdf8);
      cableRouterPC2.material.emissiveIntensity = 0.6;

      // Posición a lo largo de la curva del cable Router -> PC2
      const point = cableRouterPC2.curve.getPoint(progress);
      packetGroup.position.set(point.x, point.y + 0.07, point.z);
      break;
    }

    case 'pc2_up': {
      pc2Stack.group.visible = true;
      routerOsiGroup.visible = false;

      const entry = pc2Stack.spritesByLayer[step.layerId];
      entry.sprite.userData.setHighlight(true, entry.color);

      // El paquete sube capa por capa junto a PC2
      const targetPos = new THREE.Vector3(
        POS_PC2.x + 0.14,
        entry.worldLocalY,
        POS_PC2.z + 0.12
      );
      packetGroup.position.lerp(targetPos, Math.min(1, progress * 3 + 0.2));
      break;
    }

    case 'done': {
      pc2Stack.group.visible = true;
      const topEntry = pc2Stack.spritesByLayer.Aplicacion;
      topEntry.sprite.userData.setHighlight(true, '#22c55e');

      packetGroup.position.set(POS_PC2.x, topEntry.worldLocalY + 0.08, POS_PC2.z);
      successBanner.classList.remove('hidden');
      animState.running = false;
      animState.completed = true;
      break;
    }
  }
}

btnAnimate.addEventListener('click', startAnimation);

/* ============================================================================
 * 11. CONFIGURACIÓN DE WEBAR (ARButton + HIT-TEST + RETÍCULA + LOGS)
 * ============================================================================ */

// Escala de la maqueta en modo AR (0.35 ≈ ~1.4 m -> ~50 cm sobre una mesa)
const AR_MODEL_SCALE = 0.35;

// Estado de Hit-Test para detectar superficies reales en Android Chrome
let hitTestSource = null;
let hitTestSourceRequested = false;
let arModelPlaced = false;

// Retícula visual que indica dónde se colocará la maqueta al tocar la pantalla
const reticle = new THREE.Mesh(
  new THREE.RingGeometry(0.08, 0.11, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
);
reticle.matrixAutoUpdate = false;
reticle.visible = false;
scene.add(reticle);

// Controlador XR para detectar el toque (tap) en pantalla y anclar la maqueta
const xrController = renderer.xr.getController(0);
xrController.addEventListener('select', () => {
  if (!renderer.xr.isPresenting) return;

  if (reticle.visible) {
    // Colocamos y anclamos el grupo completo de la maqueta en la superficie detectada
    networkGroup.position.setFromMatrixPosition(reticle.matrix);
    networkGroup.quaternion.setFromRotationMatrix(reticle.matrix);
    networkGroup.scale.setScalar(AR_MODEL_SCALE);
    networkGroup.visible = true;
    arModelPlaced = true;

    console.log('[WebXR] Maqueta anclada en superficie:', networkGroup.position);
    statusText.textContent =
      'Maqueta colocada en AR. Presiona "Iniciar animación" o toca otra superficie para moverla.';
  } else {
    console.warn('[WebXR] Toque detectado, pero aún no hay superficie detectada por hit-test.');
  }
});
scene.add(xrController);

// Verificación inicial de soporte WebXR en consola para facilitar diagnóstico
if ('xr' in navigator) {
  navigator.xr
    .isSessionSupported('immersive-ar')
    .then((supported) => {
      console.log('[WebXR] Soporte immersive-ar:', supported);
    })
    .catch((err) => {
      console.error('[WebXR] Error comprobando soporte immersive-ar:', err);
    });
} else {
  console.warn('[WebXR] navigator.xr no está disponible en este navegador.');
}

// Captura errores silenciosos de ARButton.js si requestSession falla tras aceptar cámara
window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  console.error('[WebXR] Error al iniciar sesión AR:', reason);
  if (reason && /xr|session|ar|hit-test|camera/i.test(String(reason))) {
    statusText.textContent = `No se pudo iniciar AR: ${reason.message || reason}`;
  }
});

// Creación estándar del botón AR directamente en document.body
// Usamos requiredFeatures: ['hit-test'] y optionalFeatures: ['dom-overlay']
const arButton = ARButton.createButton(renderer, {
  requiredFeatures: ['hit-test'],
  optionalFeatures: ['dom-overlay'],
  domOverlay: { root: uiOverlay }
});
document.body.appendChild(arButton);

// Al entrar en modo AR: hacemos el fondo totalmente transparente para ver la cámara
renderer.xr.addEventListener('sessionstart', () => {
  console.log('[WebXR] Sesión AR iniciada correctamente.');
  scene.background = null;
  renderer.setClearColor(0x000000, 0);
  controls.enabled = false;

  // Ocultamos la maqueta hasta que el usuario toque una superficie detectada
  arModelPlaced = false;
  hitTestSource = null;
  hitTestSourceRequested = false;
  reticle.visible = false;

  networkGroup.visible = false;
  networkGroup.scale.setScalar(AR_MODEL_SCALE);
  statusText.textContent =
    'Modo AR activo: mueve el celular lento hacia una mesa o piso y toca para colocar la maqueta.';
});

// Al salir de AR: restauramos la vista 3D normal en el navegador
renderer.xr.addEventListener('sessionend', () => {
  console.log('[WebXR] Sesión AR finalizada.');
  hitTestSource = null;
  hitTestSourceRequested = false;
  reticle.visible = false;

  scene.background = DEFAULT_BG_COLOR;
  renderer.setClearColor(DEFAULT_BG_COLOR, 1);
  controls.enabled = true;

  networkGroup.visible = true;
  networkGroup.scale.setScalar(1);
  networkGroup.position.set(0, 0, 0);
  networkGroup.quaternion.identity();
  statusText.textContent =
    'Saliste de AR. Presiona "Iniciar animación" o vuelve a entrar en AR.';
});

/* ============================================================================
 * 12. LOOP PRINCIPAL DE RENDER Y ANIMACIÓN (renderer.setAnimationLoop)
 * ============================================================================ */
const clock = new THREE.Clock();

function animate(_timestamp, frame) {
  const delta = Math.min(clock.getDelta(), 0.1);
  const elapsed = clock.getElapsedTime();

  // Lógica de Hit-Test por frame cuando la sesión WebXR está activa
  if (frame && renderer.xr.isPresenting) {
    const session = renderer.xr.getSession();
    const referenceSpace = renderer.xr.getReferenceSpace();

    if (!hitTestSourceRequested && session) {
      hitTestSourceRequested = true;
      session
        .requestReferenceSpace('viewer')
        .then((viewerSpace) => session.requestHitTestSource({ space: viewerSpace }))
        .then((source) => {
          hitTestSource = source;
          console.log('[WebXR] Hit-test source creado correctamente.');
        })
        .catch((err) => {
          console.error('[WebXR] Error creando hit-test source:', err);
          // Fallback: si hit-test falla, mostramos la maqueta frente al usuario
          if (!arModelPlaced) {
            networkGroup.position.set(0, -0.35, -1.15);
            networkGroup.scale.setScalar(AR_MODEL_SCALE);
            networkGroup.visible = true;
            arModelPlaced = true;
          }
        });
    }

    if (hitTestSource && referenceSpace) {
      const hitTestResults = frame.getHitTestResults(hitTestSource);
      if (hitTestResults.length > 0) {
        const hitPose = hitTestResults[0].getPose(referenceSpace);
        if (hitPose) {
          reticle.visible = true;
          reticle.matrix.fromArray(hitPose.transform.matrix);
        }
      } else {
        reticle.visible = false;
      }
    }
  }

  // Extra 1: Parpadeo suave de las luces LED del router
  const isRouterActive =
    animState.running &&
    (TIMELINE_STEPS[animState.stepIndex]?.type === 'router_enlace' ||
      TIMELINE_STEPS[animState.stepIndex]?.type === 'router_red');
  const blinkSpeed = isRouterActive ? 10 : 3.2;

  router.leds.forEach((led) => {
    const pulse = 0.45 + 0.55 * Math.sin(elapsed * blinkSpeed + led.phase);
    led.mat.emissiveIntensity = pulse * (isRouterActive ? 1.8 : 1.0);
  });

  // Extra 2: Pulso suave en el efecto glow del paquete
  if (packetGroup.visible) {
    const glowScale = 1 + 0.14 * Math.sin(elapsed * 6);
    packetGlow.scale.setScalar(glowScale);
  }

  // Avance del timeline de la animación OSI
  if (animState.running) {
    const currentStep = TIMELINE_STEPS[animState.stepIndex];
    animState.stepElapsed += delta;
    const progress = Math.min(animState.stepElapsed / currentStep.duration, 1);

    applyStepVisuals(currentStep, progress);

    if (animState.stepElapsed >= currentStep.duration) {
      animState.stepIndex += 1;
      animState.stepElapsed = 0;

      if (animState.stepIndex < TIMELINE_STEPS.length) {
        applyStepVisuals(TIMELINE_STEPS[animState.stepIndex], 0);
      } else {
        animState.running = false;
      }
    }
  }

  if (controls.enabled) {
    controls.update();
  }

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);

// Ajuste responsivo al cambiar tamaño de ventana o rotar el celular
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
