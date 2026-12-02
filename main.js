/* ============================================================================
 * VISUALIZACIÓN MODELO OSI - WEBAR CON MARCADOR (AR.js + Three.js)
 * ============================================================================
 * Adaptado a la maqueta física de 2 niveles:
 * - Marcador HIRO pegado en el centro blanco del nivel superior.
 * - Nivel superior izquierdo: Oficina Izquierda (PC1 - Origen)
 * - Nivel superior derecho:   Oficina Derecha (PC2 - Destino)
 * - Nivel inferior centro:    Routers / Switch + 2 Racks de Servidores
 * - Nivel inferior izquierdo: Recepción (Laptop)
 * - Nivel inferior derecho:   Mesa de Laptops
 */

/* ============================================================================
 * 1. CONFIGURACIÓN DE LAS 7 CAPAS DEL MODELO OSI
 * ============================================================================ */
const OSI_LAYERS = [
  {
    id: 'Aplicacion',
    label: '7. Aplicación',
    color: '#ef4444',
    descOrigen: 'PC1 (Oficina Izq) crea el mensaje en la aplicación.',
    descDestino: 'PC2 (Oficina Der) entrega el mensaje final a la aplicación.'
  },
  {
    id: 'Presentacion',
    label: '6. Presentación',
    color: '#f97316',
    descOrigen: 'PC1 codifica, comprime y cifra los datos.',
    descDestino: 'PC2 descifra y decodifica los datos recibidos.'
  },
  {
    id: 'Sesion',
    label: '5. Sesión',
    color: '#eab308',
    descOrigen: 'PC1 establece y coordina la sesión de comunicación.',
    descDestino: 'PC2 valida la sesión y sincroniza la recepción.'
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
    descOrigen: 'PC1 agrega direcciones IP origen y destino (paquete).',
    descDestino: 'PC2 verifica la dirección IP y acepta el paquete.'
  },
  {
    id: 'Enlace',
    label: '2. Enlace',
    color: '#3b82f6',
    descOrigen: 'PC1 encapsula el paquete en una trama con dirección MAC.',
    descDestino: 'PC2 verifica la trama MAC y extrae el paquete.'
  },
  {
    id: 'Fisica',
    label: '1. Física',
    color: '#a855f7',
    descOrigen: 'PC1 convierte los bits en señales por el cable de red.',
    descDestino: 'PC2 recibe las señales físicas y recupera los bits.'
  }
];

/* ============================================================================
 * 2. REFERENCIAS AL DOM
 * ============================================================================ */
const btnAnimate = document.getElementById('btn-animate');
const btnToggleView = document.getElementById('btn-toggle-view');
const scaleSlider = document.getElementById('scale-slider');
const statusText = document.getElementById('status-text');
const markerBadge = document.getElementById('marker-badge');
const successBanner = document.getElementById('success-banner');
const osiListItems = Array.from(document.querySelectorAll('#osi-list li'));

/* ============================================================================
 * 3. ESCENA, CÁMARA Y RENDERER TRANSPARENTE PARA AR.js
 * ============================================================================ */
const scene = new THREE.Scene();
const camera = new THREE.Camera();
scene.add(camera);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true
});
renderer.setClearColor(new THREE.Color('lightgrey'), 0);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.domElement.style.position = 'fixed';
renderer.domElement.style.top = '0px';
renderer.domElement.style.left = '0px';
renderer.domElement.style.zIndex = '2';
document.body.appendChild(renderer.domElement);

// Luces para que los componentes 3D se vean claros sobre la cámara real
scene.add(new THREE.AmbientLight(0xffffff, 0.9));
const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
dirLight.position.set(2, 4, 3);
scene.add(dirLight);

/* ============================================================================
 * 4. CONFIGURACIÓN DE AR.js (CÁMARA + MARCADOR HIRO)
 * ============================================================================ */
const arToolkitSource = new THREEx.ArToolkitSource({
  sourceType: 'webcam'
});

function onResize() {
  if (typeof isPreviewMode !== 'undefined' && isPreviewMode) return;
  arToolkitSource.onResizeElement();
  arToolkitSource.copyElementSizeTo(renderer.domElement);
  if (arToolkitContext.arController !== null) {
    arToolkitSource.copyElementSizeTo(arToolkitContext.arController.canvas);
  }
}

arToolkitSource.init(
  () => {
    setTimeout(onResize, 800);
    console.log('[AR.js] Cámara inicializada correctamente.');
  },
  (err) => {
    console.error('[AR.js] Error al abrir la cámara:', err);
    statusText.textContent =
      'No se pudo abrir la cámara. Verifica los permisos y que estés usando HTTPS.';
  }
);

window.addEventListener('resize', onResize);

const arToolkitContext = new THREEx.ArToolkitContext({
  cameraParametersUrl:
    'https://cdn.jsdelivr.net/gh/AR-js-org/AR.js@3.4.5/data/data/camera_para.dat',
  detectionMode: 'mono'
});

arToolkitContext.init(() => {
  camera.projectionMatrix.copy(arToolkitContext.getProjectionMatrix());
  console.log('[AR.js] Contexto AR listo.');
});

// Grupo raíz anclado al marcador HIRO (modo AR principal)
const markerRoot = new THREE.Group();
scene.add(markerRoot);

new THREEx.ArMarkerControls(arToolkitContext, markerRoot, {
  type: 'pattern',
  patternUrl:
    'https://cdn.jsdelivr.net/gh/AR-js-org/AR.js@3.4.5/data/data/patt.hiro'
});

/* ============================================================================
 * 4.1 MODO VISTA 3D SIN CÁMARA (PARA AFINAR ANIMACIÓN EN PC)
 * ============================================================================ */
let isPreviewMode = false;

const previewCamera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
previewCamera.position.set(0, 2.35, 3.85);

const orbitControls = new THREE.OrbitControls(previewCamera, renderer.domElement);
orbitControls.enableDamping = true;
orbitControls.target.set(0, 0.25, 0.45);
orbitControls.enabled = false;

// Grupo raíz exclusivo para la vista 3D sin cámara (con cuadrícula de referencia)
const previewRoot = new THREE.Group();
previewRoot.visible = false;
const previewGrid = new THREE.GridHelper(5, 20, 0x334155, 0x1e293b);
previewGrid.position.set(0, -0.35, 0.5);
previewRoot.add(previewGrid);
scene.add(previewRoot);

function setViewMode(preview) {
  isPreviewMode = preview;

  if (isPreviewMode) {
    // Pasamos la red al grupo de vista 3D y ocultamos el video de la cámara
    previewRoot.add(networkGroup);
    networkGroup.position.set(0, 0, 0);
    networkGroup.rotation.set(0, 0, 0);
    previewRoot.visible = true;

    if (arToolkitSource.domElement) {
      arToolkitSource.domElement.style.display = 'none';
    }

    document.body.classList.add('preview-3d');
    scene.background = new THREE.Color(0x0d1117);
    renderer.setClearColor(0x0d1117, 1);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.marginLeft = '0px';
    renderer.domElement.style.marginTop = '0px';

    previewCamera.aspect = window.innerWidth / window.innerHeight;
    previewCamera.updateProjectionMatrix();
    orbitControls.enabled = true;

    markerBadge.textContent = 'Vista 3D (Sin cámara)';
    markerBadge.classList.remove('searching');
    markerBadge.classList.add('found');

    btnToggleView.textContent = 'Volver a cámara AR';
    btnToggleView.classList.add('active-mode');
  } else {
    // Regresamos la red al marcador HIRO y mostramos de nuevo la cámara
    markerRoot.add(networkGroup);
    networkGroup.position.set(0, 0, 0);
    networkGroup.rotation.set(0, 0, 0);
    previewRoot.visible = false;

    if (arToolkitSource.domElement) {
      arToolkitSource.domElement.style.display = '';
    }

    document.body.classList.remove('preview-3d');
    scene.background = null;
    renderer.setClearColor(new THREE.Color('lightgrey'), 0);
    orbitControls.enabled = false;

    btnToggleView.textContent = 'Vista 3D (Sin cámara)';
    btnToggleView.classList.remove('active-mode');
    onResize();
  }
}

btnToggleView.addEventListener('click', () => {
  setViewMode(!isPreviewMode);
});

window.addEventListener('resize', () => {
  previewCamera.aspect = window.innerWidth / window.innerHeight;
  previewCamera.updateProjectionMatrix();
  if (isPreviewMode) {
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
});

/* ============================================================================
 * 5. GRUPO PRINCIPAL DE LA RED (ALINEADO CON TU MAQUETA FÍSICA)
 * ============================================================================
 * El marcador HIRO (1x1 unidad) va pegado en el centro blanco del nivel superior.
 * Desde ahí posicionamos cada componente 3D sobre su zona real de la maqueta.
 */
const networkGroup = new THREE.Group();
networkGroup.scale.setScalar(parseFloat(scaleSlider.value));
markerRoot.add(networkGroup);

// Slider para ajustar rápidamente el tamaño sobre la maqueta real
scaleSlider.addEventListener('input', () => {
  networkGroup.scale.setScalar(parseFloat(scaleSlider.value));
});

/* ============================================================================
 * 6. UTILIDAD PARA CREAR ETIQUETAS 3D (SPRITES CON CANVAS)
 * ============================================================================ */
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

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  function draw(currentBg, currentBorder, currentTextColor) {
    ctx.clearRect(0, 0, width, height);

    // Rectángulo redondeado compatible con todos los navegadores móviles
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
  texture.needsUpdate = true;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(scale[0], scale[1], 1);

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
 * 7. MODELOS 3D DE LOS COMPONENTES SOBRE LA MAQUETA
 * ============================================================================ */

// Computadora de escritorio (torre + monitor + teclado)
function createDesktopPC(name, position, screenColor = 0x0ea5e9) {
  const pcGroup = new THREE.Group();
  pcGroup.position.copy(position);

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.55,
    metalness: 0.3
  });

  // Torre
  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.28), darkMat);
  tower.position.set(0.22, 0.17, 0);
  pcGroup.add(tower);

  // Monitor
  const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.03), darkMat);
  monitor.position.set(-0.06, 0.22, 0);
  pcGroup.add(monitor);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.18),
    new THREE.MeshStandardMaterial({
      color: screenColor,
      emissive: screenColor,
      emissiveIntensity: 0.6
    })
  );
  screen.position.set(-0.06, 0.22, 0.017);
  pcGroup.add(screen);

  // Teclado
  const keyboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.02, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x334155 })
  );
  keyboard.position.set(-0.06, 0.01, 0.14);
  pcGroup.add(keyboard);

  // Etiqueta flotante
  const label = createTextSprite(name, { scale: [0.85, 0.18] });
  label.position.set(0, 0.52, 0);
  pcGroup.add(label);

  networkGroup.add(pcGroup);
  return pcGroup;
}

// Laptop simple (para Recepción y Mesa de Laptops)
function createLaptopNode(name, position, screenColor = 0x64748b) {
  const g = new THREE.Group();
  g.position.copy(position);

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.02, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
  );
  base.position.y = 0.01;
  g.add(base);

  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.17, 0.015),
    new THREE.MeshStandardMaterial({
      color: screenColor,
      emissive: screenColor,
      emissiveIntensity: 0.35
    })
  );
  lid.position.set(0, 0.1, -0.09);
  g.add(lid);

  const label = createTextSprite(name, { scale: [0.78, 0.16] });
  label.position.set(0, 0.36, 0);
  g.add(label);

  networkGroup.add(g);
  return g;
}

// Router / Switch + 2 Racks de Servidores (nivel inferior centro de tu maqueta)
function createCenterServersAndRouter(position) {
  const group = new THREE.Group();
  group.position.copy(position);

  // 2 Racks de servidores (negro y gris, igual que en la foto)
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

  // Router / Switch encima de los racks
  const routerMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    emissive: 0x0f172a,
    emissiveIntensity: 0.25,
    roughness: 0.35
  });
  const routerBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.12, 0.24),
    routerMat
  );
  routerBody.position.set(0, 0.58, 0);
  group.add(routerBody);

  // Luces LED parpadeantes del Router
  const leds = [];
  const ledColors = [0x22c55e, 0x38bdf8, 0x22c55e, 0xfacc15, 0x38bdf8];
  ledColors.forEach((color, idx) => {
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

/* ============================================================================
 * POSICIONES MAPEADAS A LA MAQUETA REAL (respecto al marcador HIRO central)
 * ============================================================================ */
const POS_PC1 = new THREE.Vector3(-1.35, 0.0, -0.15);      // Nivel sup. izq (Oficina 1)
const POS_PC2 = new THREE.Vector3(1.35, 0.0, -0.15);       // Nivel sup. der (Oficina 2)
const POS_ROUTER = new THREE.Vector3(0.0, -0.32, 0.78);    // Nivel inf. centro (Racks + Router)
const POS_RECEPTION = new THREE.Vector3(-1.25, -0.32, 1.4);// Nivel inf. izq (Recepción)
const POS_LAPTOPS = new THREE.Vector3(1.25, -0.32, 1.4);   // Nivel inf. der (Mesa Laptops)

createDesktopPC('PC1 (Oficina Izq)', POS_PC1, 0x0ea5e9);
createDesktopPC('PC2 (Oficina Der)', POS_PC2, 0x10b981);
const router = createCenterServersAndRouter(POS_ROUTER);
createLaptopNode('Recepción', POS_RECEPTION, 0x64748b);
createLaptopNode('Mesa Laptops', POS_LAPTOPS, 0x64748b);

/* ============================================================================
 * 8. CABLES / CONEXIONES ENTRE LOS NODOS DE LA MAQUETA
 * ============================================================================ */
function createCable(start, end, arcHeight = 0.15, color = 0x38bdf8) {
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  mid.y += arcHeight;

  const curve = new THREE.CatmullRomCurve3([start.clone(), mid, end.clone()]);
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 32, 0.018, 8, false),
    new THREE.MeshStandardMaterial({
      color,
      emissive: 0x000000,
      roughness: 0.45
    })
  );
  networkGroup.add(mesh);
  return { mesh, material: mesh.material, curve };
}

const routerTopPos = new THREE.Vector3(POS_ROUTER.x, POS_ROUTER.y + 0.58, POS_ROUTER.z);
const pc1PortPos = new THREE.Vector3(POS_PC1.x, POS_PC1.y + 0.08, POS_PC1.z);
const pc2PortPos = new THREE.Vector3(POS_PC2.x, POS_PC2.y + 0.08, POS_PC2.z);

const cablePC1Router = createCable(pc1PortPos, routerTopPos, 0.12, 0x38bdf8);
const cableRouterPC2 = createCable(routerTopPos, pc2PortPos, 0.12, 0x38bdf8);
createCable(
  new THREE.Vector3(POS_RECEPTION.x, POS_RECEPTION.y + 0.05, POS_RECEPTION.z),
  routerTopPos,
  0.08,
  0x64748b
);
createCable(
  new THREE.Vector3(POS_LAPTOPS.x, POS_LAPTOPS.y + 0.05, POS_LAPTOPS.z),
  routerTopPos,
  0.08,
  0x64748b
);

/* ============================================================================
 * 9. PILAS DE ETIQUETAS 3D DE LAS 7 CAPAS OSI (PC1, ROUTER Y PC2)
 * ============================================================================ */
function createOSIStack(anchorPosition, xOffset) {
  const stackGroup = new THREE.Group();
  stackGroup.position.set(anchorPosition.x + xOffset, anchorPosition.y + 0.12, anchorPosition.z);
  stackGroup.visible = false;

  const spritesByLayer = {};
  const stepY = 0.16;

  OSI_LAYERS.forEach((layer, index) => {
    const y = (OSI_LAYERS.length - 1 - index) * stepY;
    const sprite = createTextSprite(layer.label, {
      width: 340,
      height: 68,
      fontSize: 30,
      scale: [0.58, 0.12]
    });
    sprite.position.set(0, y, 0);
    sprite.userData.setHighlight(false);
    stackGroup.add(sprite);

    spritesByLayer[layer.id] = {
      sprite,
      worldLocalY: anchorPosition.y + 0.12 + y,
      color: layer.color
    };
  });

  networkGroup.add(stackGroup);
  return { group: stackGroup, spritesByLayer };
}

const pc1Stack = createOSIStack(POS_PC1, -0.5);
const pc2Stack = createOSIStack(POS_PC2, 0.5);

// Indicador de capas Red y Enlace sobre el Router
const routerOsiGroup = new THREE.Group();
routerOsiGroup.position.set(POS_ROUTER.x, POS_ROUTER.y + 1.05, POS_ROUTER.z);
routerOsiGroup.visible = false;

const routerLayerRed = createTextSprite('3. Red (IP)', { scale: [0.6, 0.13] });
routerLayerRed.position.set(0, 0.16, 0);
routerLayerRed.userData.setHighlight(false);

const routerLayerEnlace = createTextSprite('2. Enlace (MAC)', { scale: [0.64, 0.13] });
routerLayerEnlace.position.set(0, 0, 0);
routerLayerEnlace.userData.setHighlight(false);

routerOsiGroup.add(routerLayerRed, routerLayerEnlace);
networkGroup.add(routerOsiGroup);

/* ============================================================================
 * 10. PAQUETE DE DATOS (ESFERA BRILLANTE + EFECTO GLOW)
 * ============================================================================ */
const packetGroup = new THREE.Group();
packetGroup.visible = false;

const packetCoreMat = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x38bdf8,
  emissiveIntensity: 1.6,
  roughness: 0.15
});
packetGroup.add(
  new THREE.Mesh(new THREE.SphereGeometry(0.08, 24, 24), packetCoreMat)
);

const packetGlowMat = new THREE.MeshBasicMaterial({
  color: 0x7dd3fc,
  transparent: true,
  opacity: 0.4,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
const packetGlow = new THREE.Mesh(
  new THREE.SphereGeometry(0.14, 24, 24),
  packetGlowMat
);
packetGroup.add(packetGlow);

networkGroup.add(packetGroup);

function setPacketColor(hexColor) {
  packetCoreMat.color.set(hexColor);
  packetCoreMat.emissive.set(hexColor);
  packetGlowMat.color.set(hexColor);
}

/* ============================================================================
 * 11. TIMELINE DE LA ANIMACIÓN DEL MODELO OSI
 * ============================================================================ */
const TIMELINE_STEPS = [
  {
    type: 'spawn',
    duration: 1.0,
    layerId: 'Aplicacion',
    message: 'Inicio: PC1 (Oficina Izq) genera un mensaje para PC2 (Oficina Der).'
  },
  ...OSI_LAYERS.map((layer) => ({
    type: 'pc1_down',
    duration: 1.15,
    layerId: layer.id,
    color: layer.color,
    message: `PC1 (Bajada) - ${layer.label}: ${layer.descOrigen}`
  })),
  {
    type: 'travel_to_router',
    duration: 2.0,
    layerId: 'Fisica',
    color: '#a855f7',
    message: 'Transmisión física: el paquete viaja por el cable hacia el Router central.'
  },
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
    message: 'Router - 3. Red: analiza la dirección IP y enruta hacia PC2.'
  },
  {
    type: 'travel_to_pc2',
    duration: 2.0,
    layerId: 'Fisica',
    color: '#a855f7',
    message: 'Transmisión física: el paquete viaja del Router hacia PC2 (Oficina Der).'
  },
  ...[...OSI_LAYERS].reverse().map((layer) => ({
    type: 'pc2_up',
    duration: 1.15,
    layerId: layer.id,
    color: layer.color,
    message: `PC2 (Subida) - ${layer.label}: ${layer.descDestino}`
  })),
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
  stepIndex: 0,
  stepElapsed: 0
};

function highlightHudLayer(layerId) {
  osiListItems.forEach((item) => {
    item.classList.toggle('active', item.dataset.layer === layerId);
  });
}

function clear3DHighlights() {
  Object.values(pc1Stack.spritesByLayer).forEach((entry) =>
    entry.sprite.userData.setHighlight(false)
  );
  Object.values(pc2Stack.spritesByLayer).forEach((entry) =>
    entry.sprite.userData.setHighlight(false)
  );
  routerLayerRed.userData.setHighlight(false);
  routerLayerEnlace.userData.setHighlight(false);

  router.routerMat.emissive.setHex(0x0f172a);
  router.routerMat.emissiveIntensity = 0.25;
  cablePC1Router.material.emissive.setHex(0x000000);
  cableRouterPC2.material.emissive.setHex(0x000000);
}

function startAnimation() {
  animState.running = true;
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
      const entry = pc1Stack.spritesByLayer[step.layerId];
      entry.sprite.userData.setHighlight(true, entry.color);

      const targetPos = new THREE.Vector3(
        POS_PC1.x - 0.16,
        entry.worldLocalY,
        POS_PC1.z + 0.1
      );
      packetGroup.position.lerp(targetPos, Math.min(1, progress * 3 + 0.2));
      break;
    }

    case 'travel_to_router': {
      pc1Stack.group.visible = false;
      cablePC1Router.material.emissive.setHex(0x38bdf8);
      cablePC1Router.material.emissiveIntensity = 0.7;

      const point = cablePC1Router.curve.getPoint(progress);
      packetGroup.position.set(point.x, point.y + 0.07, point.z);
      break;
    }

    case 'router_enlace': {
      routerOsiGroup.visible = true;
      routerLayerEnlace.userData.setHighlight(true, '#3b82f6');
      router.routerMat.emissive.setHex(0x2563eb);
      router.routerMat.emissiveIntensity = 0.8;

      packetGroup.position.set(POS_ROUTER.x, POS_ROUTER.y + 0.76, POS_ROUTER.z);
      break;
    }

    case 'router_red': {
      routerOsiGroup.visible = true;
      routerLayerRed.userData.setHighlight(true, '#06b6d4');
      router.routerMat.emissive.setHex(0x06b6d4);
      router.routerMat.emissiveIntensity = 0.85;

      packetGroup.position.set(POS_ROUTER.x, POS_ROUTER.y + 0.82, POS_ROUTER.z);
      break;
    }

    case 'travel_to_pc2': {
      routerOsiGroup.visible = false;
      cableRouterPC2.material.emissive.setHex(0x38bdf8);
      cableRouterPC2.material.emissiveIntensity = 0.7;

      const point = cableRouterPC2.curve.getPoint(progress);
      packetGroup.position.set(point.x, point.y + 0.07, point.z);
      break;
    }

    case 'pc2_up': {
      pc2Stack.group.visible = true;
      const entry = pc2Stack.spritesByLayer[step.layerId];
      entry.sprite.userData.setHighlight(true, entry.color);

      const targetPos = new THREE.Vector3(
        POS_PC2.x + 0.16,
        entry.worldLocalY,
        POS_PC2.z + 0.1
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
      break;
    }
  }
}

btnAnimate.addEventListener('click', startAnimation);

/* ============================================================================
 * 12. LOOP PRINCIPAL DE RENDER Y TRACKING AR
 * ============================================================================ */
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.1);
  const elapsed = clock.getElapsedTime();

  // En modo AR actualizamos tracking del marcador; en Vista 3D actualizamos OrbitControls
  if (isPreviewMode) {
    orbitControls.update();
  } else {
    if (arToolkitSource.ready !== false) {
      arToolkitContext.update(arToolkitSource.domElement);
    }

    // Indicador visual en pantalla de si el marcador está siendo detectado
    if (markerRoot.visible) {
      markerBadge.textContent = 'Marcador detectado';
      markerBadge.classList.remove('searching');
      markerBadge.classList.add('found');
    } else {
      markerBadge.textContent = 'Buscando marcador HIRO...';
      markerBadge.classList.remove('found');
      markerBadge.classList.add('searching');
    }
  }

  // Parpadeo suave de los LEDs del router
  const isRouterActive =
    animState.running &&
    (TIMELINE_STEPS[animState.stepIndex]?.type === 'router_enlace' ||
      TIMELINE_STEPS[animState.stepIndex]?.type === 'router_red');
  const blinkSpeed = isRouterActive ? 10 : 3.2;

  router.leds.forEach((led) => {
    const pulse = 0.45 + 0.55 * Math.sin(elapsed * blinkSpeed + led.phase);
    led.mat.emissiveIntensity = pulse * (isRouterActive ? 1.8 : 1.0);
  });

  // Pulso del efecto glow del paquete
  if (packetGroup.visible) {
    packetGlow.scale.setScalar(1 + 0.14 * Math.sin(elapsed * 6));
  }

  // Avance de la animación OSI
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

  renderer.render(scene, isPreviewMode ? previewCamera : camera);
}

animate();
