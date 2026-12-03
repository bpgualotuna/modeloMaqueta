/* ============================================================================
 * COMPONENTES VISUALES 3D: DataPacketVisual y NetworkTransmissionAnimator
 * ============================================================================
 * Reutiliza geometrías y materiales nativos de Three.js para representar:
 * - Bloques independientes: [ETHERNET][IP][TCP][DATOS][FCS]
 * - Animaciones suaves (ease-in-out) de acoplamiento y retiro de cabeceras
 * - Tarjeta contextual 3D flotante (chat, UTF-8, tabla de enrutamiento, MACs)
 * - Pulsos luminosos y bits (0/1) viajando por las curvas existentes de cables
 */

(function () {
  function easeInOutCubic(t) {
    const x = Math.max(0, Math.min(1, t));
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  // Utilidad para crear un Sprite con texto multilínea nítido (2x resolución)
  function createCardSprite(width, height, scaleX, scaleY) {
    const dpr = 2;
    const canvas = document.createElement('canvas');
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;

    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(scaleX, scaleY, 1);

    let lastKey = '';

    sprite.userData.updateCard = function (title, lines, accentColor = '#38bdf8') {
      const key = `${title}|${lines.join('|')}|${accentColor}`;
      if (key === lastKey) return;
      lastKey = key;

      ctx.clearRect(0, 0, width, height);

      // Fondo redondeado oscuro
      const r = 18;
      const x = 6;
      const y = 6;
      const w = width - 12;
      const h = height - 12;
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

      ctx.fillStyle = 'rgba(13, 17, 23, 0.92)';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = accentColor;
      ctx.stroke();

      // Barra de título
      ctx.fillStyle = accentColor;
      ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, width / 2, 34);

      // Líneas de contenido
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 22px ui-monospace, SFMono-Regular, Consolas, monospace';
      lines.forEach((line, idx) => {
        ctx.fillText(line, width / 2, 72 + idx * 30);
      });

      texture.needsUpdate = true;
    };

    return sprite;
  }

  // Crea un bloque 3D etiquetado (DATOS, TCP, IP, ETHERNET, FCS)
  function createBlock(name, colorHex, width) {
    const group = new THREE.Group();
    const color = new THREE.Color(colorHex);

    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.2,
      transparent: true,
      opacity: 1
    });

    const box = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, 0.14), mat);
    group.add(box);

    // Borde sutil para legibilidad
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(box.geometry),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })
    );
    group.add(edges);

    // Etiqueta del bloque en alta nitidez (2x)
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 440;
    labelCanvas.height = 128;
    const ctx = labelCanvas.getContext('2d');
    ctx.scale(2, 2);
    ctx.fillStyle = 'rgba(13, 17, 23, 0.88)';
    ctx.fillRect(6, 6, 208, 52);
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 208, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 110, 33);

    const labelTex = new THREE.CanvasTexture(labelCanvas);
    labelTex.minFilter = THREE.LinearFilter;
    labelTex.magFilter = THREE.LinearFilter;
    labelTex.generateMipmaps = false;
    const labelSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false })
    );
    labelSprite.scale.set(Math.max(0.22, width * 1.15), 0.085, 1);
    labelSprite.position.set(0, 0.13, 0);
    group.add(labelSprite);

    group.userData = { mat, width };
    return group;
  }

  /* ==========================================================================
   * CLASE DataPacketVisual
   * ========================================================================== */
  class DataPacketVisual {
    constructor(parentGroup) {
      const C = window.OSI_CONFIG.colors;
      this.group = new THREE.Group();
      this.group.visible = false;
      parentGroup.add(this.group);

      // Bloques independientes reutilizables
      this.blocks = {
        ETHERNET: createBlock('ETH', C[2], 0.2),
        IP: createBlock('IP', C[3], 0.18),
        TCP: createBlock('TCP', C[4], 0.18),
        DATOS: createBlock('DATOS', C[7], 0.26),
        FCS: createBlock('FCS', C[2], 0.13)
      };

      Object.values(this.blocks).forEach((b) => {
        b.visible = false;
        this.group.add(b);
      });

      // Anillo naranja para Capa 5 (Sesión) y efecto escaneo rosa para Capa 6
      this.auraMat = new THREE.MeshBasicMaterial({
        color: C[5],
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide
      });
      this.auraRing = new THREE.Mesh(
        new THREE.RingGeometry(0.18, 0.22, 32),
        this.auraMat
      );
      this.auraRing.rotation.x = -Math.PI / 2;
      this.auraRing.visible = false;
      this.group.add(this.auraRing);

      // Plano verde de escaneo 3D para el Paso 10 (enrutamiento IP en el Router)
      this.scanPlaneMat = new THREE.MeshBasicMaterial({
        color: C[3],
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      this.scanPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.75, 0.24),
        this.scanPlaneMat
      );
      this.scanPlane.rotation.x = -Math.PI / 2;
      this.scanPlane.visible = false;
      this.group.add(this.scanPlane);

      // Tarjeta contextual flotante sobre el paquete (chat, UTF-8, tabla rutas, etc.)
      this.card = createCardSprite(520, 175, 0.98, 0.33);
      this.card.position.set(0, 0.42, 0);
      this.card.visible = false;
      this.group.add(this.card);
    }

    setPosition(vec3) {
      this.group.position.copy(vec3);
    }

    // Coloca los bloques visibles centrados horizontalmente
    layoutBlocks(activeNames, offsets = {}) {
      const gap = 0.025;
      const totalWidth =
        activeNames.reduce((acc, name) => acc + this.blocks[name].userData.width, 0) +
        gap * Math.max(0, activeNames.length - 1);

      let cursorX = -totalWidth / 2;
      Object.keys(this.blocks).forEach((name) => {
        const block = this.blocks[name];
        const isActive = activeNames.includes(name);
        block.visible = isActive;
        if (!isActive) return;

        const w = block.userData.width;
        const centerX = cursorX + w / 2;
        const off = offsets[name] || { dx: 0, dy: 0, opacity: 1, scale: 1 };
        block.position.set(centerX + (off.dx || 0), off.dy || 0, 0);
        block.scale.setScalar(off.scale !== undefined ? off.scale : 1);
        block.userData.mat.opacity = off.opacity !== undefined ? off.opacity : 1;
        cursorX += w + gap;
      });
    }

    // Reconstruye y anima de forma determinista cualquier paso (1..19) en progreso 0..1
    applyStep(step, progress, elapsed) {
      const e = easeInOutCubic(progress);
      const C = window.OSI_CONFIG.colors;
      const msg = window.OSI_CONFIG.message || 'Hola';
      const hexParts = (window.OSI_CONFIG.hexBytes || '48 6F 6C 61').split(' ');
      const srcName = step.deviceLabel || 'PC1';
      this.auraRing.visible = false;
      this.scanPlane.visible = false;
      this.card.visible = true;

      switch (step.animType) {
        case 'pc1_app_chat': {
          this.group.visible = true;
          const typedCount = Math.max(1, Math.ceil(progress * msg.length));
          const typed = msg.slice(0, typedCount);
          this.card.userData.updateCard(
            `Chat ${srcName} (Capa 7)`,
            [`Escribiendo: "${typed}"`, progress > 0.75 ? 'Enviando mensaje...' : ''],
            C[7]
          );
          this.layoutBlocks(['DATOS'], {
            DATOS: { dy: (1 - e) * 0.14, scale: 0.4 + 0.6 * e, opacity: e }
          });
          break;
        }

        case 'pc1_presentation_utf8': {
          this.group.visible = true;
          const shown = hexParts
            .slice(0, Math.max(1, Math.ceil(progress * hexParts.length)))
            .join(' ');
          this.card.userData.updateCard(
            'Presentación UTF-8 (Capa 6)',
            [`Texto: "${msg}"`, `Bytes: ${shown}`],
            C[6]
          );
          this.layoutBlocks(['DATOS']);
          this.auraRing.visible = true;
          this.auraMat.color.set(C[6]);
          this.auraMat.opacity = 0.5 + 0.3 * Math.sin(elapsed * 8);
          this.auraRing.position.y = Math.sin(progress * Math.PI * 2) * 0.08;
          break;
        }

        case 'pc1_session_active': {
          this.group.visible = true;
          this.card.userData.updateCard(
            'Sesión Lógica (Capa 5)',
            ['PC1 ⇄ PC2', progress > 0.35 ? 'Estado: Sesión activa ✓' : 'Verificando diálogo...'],
            C[5]
          );
          this.layoutBlocks(['DATOS']);
          this.auraRing.visible = true;
          this.auraMat.color.set(C[5]);
          this.auraMat.opacity = 0.65;
          this.auraRing.position.y = 0;
          this.auraRing.scale.setScalar(1 + 0.12 * Math.sin(elapsed * 6));
          break;
        }

        case 'pc1_add_tcp': {
          this.group.visible = true;
          this.card.userData.updateCard(
            'SEGMENTO TCP (Capa 4)',
            ['Src: 51000 → Dst: 8080', 'SEQ: 1001'],
            C[4]
          );
          this.layoutBlocks(['TCP', 'DATOS'], {
            TCP: { dx: -(1 - e) * 0.38, dy: (1 - e) * 0.18, opacity: Math.min(1, e * 1.4) }
          });
          break;
        }

        case 'pc1_add_ip': {
          this.group.visible = true;
          this.card.userData.updateCard(
            'PAQUETE IPv4 (Capa 3)',
            ['192.168.1.10 → 192.168.2.20', 'TTL: 64 | Otra red → Gateway'],
            C[3]
          );
          this.layoutBlocks(['IP', 'TCP', 'DATOS'], {
            IP: { dx: -(1 - e) * 0.42, dy: (1 - e) * 0.18, opacity: Math.min(1, e * 1.4) }
          });
          break;
        }

        case 'pc1_add_eth': {
          this.group.visible = true;
          this.card.userData.updateCard(
            'TRAMA ETHERNET (Capa 2)',
            ['MAC: PC1 → Router (If1)', 'IP destino sigue siendo PC2'],
            C[2]
          );
          this.layoutBlocks(['ETHERNET', 'IP', 'TCP', 'DATOS', 'FCS'], {
            ETHERNET: { dx: -(1 - e) * 0.4, opacity: Math.min(1, e * 1.4) },
            FCS: { dx: (1 - e) * 0.35, opacity: Math.min(1, e * 1.4) }
          });
          break;
        }

        case 'tx_pc1_to_router':
        case 'tx_router_to_pc2': {
          // Durante transmisión física ocultamos los bloques y dejamos los pulsos en el cable
          this.group.visible = progress < 0.18;
          const fade = Math.max(0, 1 - progress / 0.18);
          this.layoutBlocks(['ETHERNET', 'IP', 'TCP', 'DATOS', 'FCS'], {
            ETHERNET: { opacity: fade },
            IP: { opacity: fade },
            TCP: { opacity: fade },
            DATOS: { opacity: fade },
            FCS: { opacity: fade }
          });
          this.card.visible = false;
          break;
        }

        case 'router_rx_phy':
        case 'pc2_rx_phy': {
          this.group.visible = true;
          this.card.userData.updateCard(
            step.device === 'ROUTER' ? 'Router - Capa 1 Física' : 'PC2 - Capa 1 Física',
            ['Señales recibidas ✓', 'Reconstruyendo trama...'],
            C[1]
          );
          this.layoutBlocks(['ETHERNET', 'IP', 'TCP', 'DATOS', 'FCS'], {
            ETHERNET: { opacity: e, scale: 0.7 + 0.3 * e },
            IP: { opacity: e, scale: 0.7 + 0.3 * e },
            TCP: { opacity: e, scale: 0.7 + 0.3 * e },
            DATOS: { opacity: e, scale: 0.7 + 0.3 * e },
            FCS: { opacity: e, scale: 0.7 + 0.3 * e }
          });
          break;
        }

        case 'router_strip_eth':
        case 'pc2_strip_eth': {
          this.group.visible = true;
          this.card.userData.updateCard(
            step.device === 'ROUTER' ? 'Router - Capa 2 Enlace' : 'PC2 - Capa 2 Enlace',
            ['MAC destino coincide ✓', 'FCS válido ✓ | Retirando ETH/FCS'],
            C[2]
          );
          const keep = 1 - e;
          this.layoutBlocks(['ETHERNET', 'IP', 'TCP', 'DATOS', 'FCS'], {
            ETHERNET: { dx: -e * 0.42, dy: e * 0.15, opacity: keep },
            FCS: { dx: e * 0.38, dy: e * 0.15, opacity: keep }
          });
          break;
        }

        case 'router_route_ip': {
          this.group.visible = true;
          this.card.userData.updateCard(
            'Tabla de Enrutamiento (Capa 3)',
            ['192.168.1.0/24 → If1', '▶ 192.168.2.0/24 → If2 | TTL 64→63'],
            C[3]
          );
          this.layoutBlocks(['IP', 'TCP', 'DATOS']);
          this.auraRing.visible = true;
          this.auraMat.color.set(C[3]);
          this.auraMat.opacity = 0.55 + 0.25 * Math.sin(elapsed * 7);
          // Escaneo 3D verde que sube y baja sobre el paquete IP
          this.scanPlane.visible = true;
          this.scanPlane.position.y = Math.sin(elapsed * 5) * 0.11;
          break;
        }

        case 'router_new_eth': {
          this.group.visible = true;
          this.card.userData.updateCard(
            'Nueva Trama Red 2 (Capa 2)',
            ['MAC nueva: Router(If2) → PC2', 'IPs iguales: .1.10 → .2.20'],
            C[2]
          );
          this.layoutBlocks(['ETHERNET', 'IP', 'TCP', 'DATOS', 'FCS'], {
            ETHERNET: { dx: -(1 - e) * 0.42, opacity: Math.min(1, e * 1.4) },
            FCS: { dx: (1 - e) * 0.36, opacity: Math.min(1, e * 1.4) }
          });
          break;
        }

        case 'pc2_strip_ip': {
          this.group.visible = true;
          this.card.userData.updateCard(
            'PC2 - Capa 3 Red',
            ['IP 192.168.2.20 coincide ✓', 'Retirando cabecera IP'],
            C[3]
          );
          this.layoutBlocks(['IP', 'TCP', 'DATOS'], {
            IP: { dx: -e * 0.42, dy: e * 0.15, opacity: 1 - e }
          });
          break;
        }

        case 'pc2_strip_tcp': {
          this.group.visible = true;
          this.card.userData.updateCard(
            'PC2 - Capa 4 Transporte',
            ['Puerto destino 8080 ✓', 'Retirando cabecera TCP'],
            C[4]
          );
          this.layoutBlocks(['TCP', 'DATOS'], {
            TCP: { dx: -e * 0.42, dy: e * 0.15, opacity: 1 - e }
          });
          break;
        }

        case 'pc2_session_rx': {
          this.group.visible = true;
          this.card.userData.updateCard(
            'PC2 - Capa 5 Sesión',
            ['Sesión activa confirmada ✓', 'Entregando a Presentación'],
            C[5]
          );
          this.layoutBlocks(['DATOS']);
          this.auraRing.visible = true;
          this.auraMat.color.set(C[5]);
          this.auraMat.opacity = 0.65;
          break;
        }

        case 'pc2_presentation_decode': {
          this.group.visible = true;
          const chars = Math.max(1, Math.ceil(progress * msg.length));
          const decoded = msg.slice(0, chars);
          this.card.userData.updateCard(
            'PC2 - Presentación (Capa 6)',
            [`${hexParts.join(' ')} → UTF-8`, `Texto: "${decoded}"`],
            C[6]
          );
          this.layoutBlocks(['DATOS']);
          this.auraRing.visible = true;
          this.auraMat.color.set(C[6]);
          this.auraMat.opacity = 0.55;
          break;
        }

        case 'pc2_app_received': {
          this.group.visible = true;
          this.card.userData.updateCard(
            'Chat PC2 - Recibido ✓',
            [`Mensaje: "${msg}"`, 'Entrega completada'],
            '#22C55E'
          );
          this.layoutBlocks(['DATOS']);
          this.auraRing.visible = true;
          this.auraMat.color.set('#22C55E');
          this.auraMat.opacity = 0.65;
          break;
        }
      }
    }

    hide() {
      this.group.visible = false;
    }
  }

  /* ==========================================================================
   * CLASE NetworkTransmissionAnimator (Pulsos azules y bits 0/1 en cables)
   * ========================================================================== */
  class NetworkTransmissionAnimator {
    constructor(parentGroup) {
      this.group = new THREE.Group();
      this.group.visible = false;
      parentGroup.add(this.group);

      this.pulses = [];
      const pulseGeo = new THREE.SphereGeometry(0.045, 16, 16);
      const pyramidGeo = new THREE.ConeGeometry(0.055, 0.11, 4);
      const pulseMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
      const pyramidMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
      const glowGeo = new THREE.SphereGeometry(0.085, 16, 16);
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0x60a5fa,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      // Pool reutilizable de 6 pulsos: esfera para cable 1 y pirámide para cable 2
      const bits = ['0', '1', '0', '0', '1', '0'];
      bits.forEach((bitChar, idx) => {
        const item = new THREE.Group();
        const sphereMesh = new THREE.Mesh(pulseGeo, pulseMat);
        const pyramidMesh = new THREE.Mesh(pyramidGeo, pyramidMat);
        pyramidMesh.visible = false;
        item.add(sphereMesh);
        item.add(pyramidMesh);
        item.add(new THREE.Mesh(glowGeo, glowMat));

        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 64;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#93c5fd';
        ctx.font = 'bold 44px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(bitChar, 32, 32);

        const tex = new THREE.CanvasTexture(c);
        const spr = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
        );
        spr.scale.set(0.11, 0.11, 1);
        spr.position.set(0, 0.11, 0);
        item.add(spr);

        this.group.add(item);
        this.pulses.push({
          mesh: item,
          sphereMesh,
          pyramidMesh,
          offset: idx * 0.12
        });
      });

      // Flujo constante de pequeñas partículas sutiles en los cables activos
      this.ambientGroup = new THREE.Group();
      parentGroup.add(this.ambientGroup);
      const sparkGeo = new THREE.SphereGeometry(0.022, 10, 10);
      const sparkMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.75
      });
      this.ambientSparks = [];
      for (let i = 0; i < 6; i++) {
        const spark = new THREE.Mesh(sparkGeo, sparkMat);
        this.ambientGroup.add(spark);
        this.ambientSparks.push({ mesh: spark, cableIdx: i < 3 ? 0 : 1, phase: (i % 3) / 3 });
      }
    }

    updateAmbient(curve1, curve2, elapsed, fast = false) {
      const speed = fast ? 0.55 : 0.22;
      this.ambientSparks.forEach((s) => {
        const curve = s.cableIdx === 0 ? curve1 : curve2;
        const t = (elapsed * speed + s.phase) % 1;
        const pt = curve.getPoint(t);
        s.mesh.position.set(pt.x, pt.y + 0.015, pt.z);
      });
    }

    updateOnCurve(curve, progress, shape = 'sphere') {
      const usePyramid = shape === 'pyramid';
      this.group.visible = true;
      this.pulses.forEach((p) => {
        p.sphereMesh.visible = !usePyramid;
        p.pyramidMesh.visible = usePyramid;

        const t = progress * 1.45 - p.offset;
        if (t >= 0 && t <= 1) {
          p.mesh.visible = true;
          const pt = curve.getPoint(t);
          p.mesh.position.set(pt.x, pt.y + 0.04, pt.z);
          if (usePyramid) {
            p.pyramidMesh.rotation.y = progress * Math.PI * 4;
          }
        } else {
          p.mesh.visible = false;
        }
      });
    }

    hide() {
      this.group.visible = false;
    }
  }

  window.DataPacketVisual = DataPacketVisual;
  window.NetworkTransmissionAnimator = NetworkTransmissionAnimator;
})();
