/* ============================================================================
 * DEFINICIÓN DECLARATIVA DE LOS 19 PASOS DEL MODELO OSI Y CONFIGURACIÓN
 * ============================================================================
 * Fuente única de verdad para:
 * - Paleta de colores por capa
 * - Escenario de red (IPs, MACs, puertos TCP, TTL)
 * - Duraciones configurables
 * - Los 19 pasos (PC1 encapsulación -> Router enrutamiento -> PC2 desencapsulación)
 */

window.OSI_CONFIG = {
  message: 'Hola',
  hexBytes: '48 6F 6C 61',
  sampleBits: '01001000 01101111 01101100 01100001',

  // Paleta oficial por capa OSI
  colors: {
    7: '#A855F7', // Aplicación - violeta
    6: '#EC4899', // Presentación - rosa
    5: '#F97316', // Sesión - naranja
    4: '#EAB308', // Transporte - amarillo
    3: '#22C55E', // Red - verde
    2: '#06B6D4', // Enlace de datos - cian
    1: '#3B82F6'  // Física - azul
  },

  layerNames: {
    7: 'Aplicación',
    6: 'Presentación',
    5: 'Sesión',
    4: 'Transporte',
    3: 'Red',
    2: 'Enlace de datos',
    1: 'Física'
  },

  // Escenario de red con dos subredes distintas
  network: {
    pc1: {
      name: 'PC1',
      ip: '192.168.1.10',
      mask: '255.255.255.0',
      gateway: '192.168.1.1',
      mac: '02:00:00:00:01:10'
    },
    routerIf1: {
      name: 'Router (Interfaz 1)',
      ip: '192.168.1.1',
      mac: '02:00:00:00:01:01'
    },
    routerIf2: {
      name: 'Router (Interfaz 2)',
      ip: '192.168.2.1',
      mac: '02:00:00:00:02:01'
    },
    pc2: {
      name: 'PC2',
      ip: '192.168.2.20',
      mask: '255.255.255.0',
      gateway: '192.168.2.1',
      mac: '02:00:00:00:02:20'
    },
    tcp: {
      protocol: 'TCP',
      srcPort: 51000,
      dstPort: 8080,
      seq: 1001
    },
    ttlInitial: 64,
    ttlAfterRouter: 63
  },

  // Duraciones base en segundos (se ajustan según velocidad 0.5x / 1x / 2x)
  durations: {
    app: 1.8,
    presentation: 1.6,
    session: 1.5,
    headerOp: 1.4,
    routing: 2.2,
    cable: 2.2,
    final: 1.6
  },

  // Escala del objeto de datos 3D respecto a la maqueta
  packetScale: 1.0,
  originDevice: 'PC1' // 'PC1' o 'RECEPTION'
};

// Genera los 19 pasos de forma dinámica según el mensaje y el dispositivo origen
window.buildOSISteps = function () {
  const N = window.OSI_CONFIG.network;
  const D = window.OSI_CONFIG.durations;
  const msg = window.OSI_CONFIG.message || 'Hola';
  const hex = window.OSI_CONFIG.hexBytes || '48 6F 6C 61';
  const bits = window.OSI_CONFIG.sampleBits || '01001000 01101111...';
  const isReception = window.OSI_CONFIG.originDevice === 'RECEPTION';
  const srcName = isReception ? 'Recepción' : 'PC1';
  const srcLabel = isReception ? 'Recepción' : 'PC1 (Oficina Izq)';
  const srcIp = isReception ? '192.168.1.15' : N.pc1.ip;
  const srcMac = isReception ? '02:00:00:00:01:15' : N.pc1.mac;

  window.OSI_STEPS = [
    // ==================== ORIGEN: ENCAPSULACIÓN (Pasos 1-7) ====================
    {
      id: 1,
      device: 'PC1',
      deviceLabel: srcName,
      layer: 7,
      phase: 'ENCAPSULATION',
      phaseLabel: 'Encapsulación',
      title: 'Generación del mensaje',
      description:
        'La capa de aplicación permite que el usuario o el software genere información que será enviada a través de la red.',
      input: `Mensaje escrito por el usuario: "${msg}"`,
      process: 'Generación de los datos de aplicación',
      output: 'Bloque de DATOS listo para procesar',
      structure: ['DATOS'],
      packetLabel: 'DATOS',
      ttl: N.ttlInitial,
      techFields: [
        ['Aplicación', 'Chat / Mensajería'],
        ['Mensaje', `"${msg}"`]
      ],
      duration: D.app,
      animType: 'pc1_app_chat'
    },
    {
      id: 2,
      device: 'PC1',
      deviceLabel: srcName,
      layer: 6,
      phase: 'ENCAPSULATION',
      phaseLabel: 'Encapsulación',
      title: 'Codificación UTF-8',
      description:
        'La capa de presentación se encarga de representar los datos en un formato que pueda interpretarse correctamente. También puede intervenir en procesos de cifrado y compresión.',
      input: `Texto: "${msg}"`,
      process: 'Codificación a bytes UTF-8',
      output: hex,
      structure: ['DATOS'],
      packetLabel: 'DATOS (UTF-8)',
      ttl: N.ttlInitial,
      techFields: [
        ['Entrada', msg],
        ['UTF-8 Hex', hex]
      ],
      duration: D.presentation,
      animType: 'pc1_presentation_utf8'
    },
    {
      id: 3,
      device: 'PC1',
      deviceLabel: srcName,
      layer: 5,
      phase: 'ENCAPSULATION',
      phaseLabel: 'Encapsulación',
      title: 'Contexto de comunicación',
      description:
        'La capa de sesión representa la gestión del diálogo entre aplicaciones y el mantenimiento de su contexto de comunicación.',
      input: `Datos codificados (${hex})`,
      process: 'Gestión del contexto de diálogo',
      output: 'Datos asociados a la sesión activa',
      structure: ['DATOS'],
      packetLabel: 'DATOS (Sesión activa)',
      ttl: N.ttlInitial,
      techFields: [
        ['Estado', 'Sesión activa'],
        ['Diálogo', `${srcName} ↔ PC2 (lógico)`]
      ],
      duration: D.session,
      animType: 'pc1_session_active'
    },
    {
      id: 4,
      device: 'PC1',
      deviceLabel: srcName,
      layer: 4,
      phase: 'ENCAPSULATION',
      phaseLabel: 'Encapsulación',
      title: 'Encapsulación TCP',
      description:
        'TCP incorpora información de transporte que permite identificar las aplicaciones y entregar los datos de manera fiable y ordenada.',
      input: `Datos (${hex})`,
      process: 'Adición de cabecera TCP',
      output: 'Segmento TCP',
      structure: ['TCP', 'DATOS'],
      packetLabel: 'SEGMENTO',
      ttl: N.ttlInitial,
      techFields: [
        ['Protocolo', 'TCP'],
        ['Puerto origen', String(N.tcp.srcPort)],
        ['Puerto destino', String(N.tcp.dstPort)],
        ['Secuencia', `SEQ ${N.tcp.seq}`]
      ],
      duration: D.headerOp,
      animType: 'pc1_add_tcp'
    },
    {
      id: 5,
      device: 'PC1',
      deviceLabel: srcName,
      layer: 3,
      phase: 'ENCAPSULATION',
      phaseLabel: 'Encapsulación',
      title: 'Direccionamiento IPv4',
      description:
        'La capa de red utiliza direcciones IP para identificar el origen y el destino de los paquetes. Cuando el destino pertenece a otra red, el paquete debe enviarse al router.',
      input: 'Segmento TCP',
      process: 'Adición de cabecera IPv4 (otra subred → Gateway)',
      output: 'Paquete IP',
      structure: ['IP', 'TCP', 'DATOS'],
      packetLabel: 'PAQUETE',
      ttl: N.ttlInitial,
      techFields: [
        ['IP origen', srcIp],
        ['IP destino', N.pc2.ip],
        ['Gateway', N.pc1.gateway],
        ['TTL', String(N.ttlInitial)]
      ],
      duration: D.headerOp,
      animType: 'pc1_add_ip'
    },
    {
      id: 6,
      device: 'PC1',
      deviceLabel: srcName,
      layer: 2,
      phase: 'ENCAPSULATION',
      phaseLabel: 'Encapsulación',
      title: 'Encapsulación Ethernet',
      description:
        'La capa de enlace prepara la información para que pueda viajar entre dispositivos de una misma red local. En este caso, la trama está dirigida al router, aunque el destino IP final sigue siendo PC2.',
      input: 'Paquete IP',
      process: 'Adición de cabecera Ethernet y FCS',
      output: 'Trama Ethernet (salto hacia Router)',
      structure: ['ETHERNET', 'IP', 'TCP', 'DATOS', 'FCS'],
      packetLabel: 'TRAMA',
      ttl: N.ttlInitial,
      techFields: [
        [`MAC origen (${srcName})`, srcMac],
        ['MAC destino (Router If1)', N.routerIf1.mac],
        ['IP final (sin cambio)', N.pc2.ip]
      ],
      duration: D.headerOp,
      animType: 'pc1_add_eth'
    },
    {
      id: 7,
      device: 'PC1',
      deviceLabel: srcName,
      layer: 1,
      phase: 'TRANSMISSION_TO_ROUTER',
      phaseLabel: 'Transmisión física',
      title: 'Transmisión por cable hacia Router',
      description:
        'La capa física transmite los bits mediante señales eléctricas, ópticas o electromagnéticas, dependiendo del medio utilizado.',
      input: 'Trama Ethernet',
      process: 'Conversión a pulsos de bits por el cable',
      output: 'Señales enviadas hacia el Router',
      structure: ['BITS'],
      packetLabel: 'BITS (Señal física)',
      ttl: N.ttlInitial,
      techFields: [
        ['Medio', `Cable Ethernet (${srcLabel} → Router)`],
        ['Bits (muestra)', bits]
      ],
      duration: D.cable,
      animType: 'tx_pc1_to_router'
    },

    // ==================== ROUTER: ENRUTAMIENTO (Pasos 8-12) ====================
    {
      id: 8,
      device: 'ROUTER',
      deviceLabel: 'ROUTER',
      layer: 1,
      phase: 'ROUTING',
      phaseLabel: 'Enrutamiento (Router)',
      title: 'Recepción física en Router',
      description:
        'El router recibe las señales del medio físico y recupera los bits transmitidos.',
      input: 'Pulsos físicos desde Red 1',
      process: 'Recuperación de bits y reconstrucción de trama',
      output: 'Trama Ethernet recibida en Interfaz 1',
      structure: ['ETHERNET', 'IP', 'TCP', 'DATOS', 'FCS'],
      packetLabel: 'TRAMA (Recibida)',
      ttl: N.ttlInitial,
      techFields: [
        ['Interfaz entrada', `If1 (${N.routerIf1.ip})`],
        ['Estado', 'Bits recuperados']
      ],
      duration: D.headerOp,
      animType: 'router_rx_phy'
    },
    {
      id: 9,
      device: 'ROUTER',
      deviceLabel: 'ROUTER',
      layer: 2,
      phase: 'ROUTING',
      phaseLabel: 'Enrutamiento (Router)',
      title: 'Validación y retiro de trama',
      description:
        'El router verifica la trama recibida y retira la información de enlace para acceder al paquete IP.',
      input: 'Trama Ethernet',
      process: 'Comprobación FCS (OK) y retiro de Ethernet + FCS',
      output: 'Paquete IP libre para enrutar',
      structure: ['IP', 'TCP', 'DATOS'],
      packetLabel: 'PAQUETE',
      ttl: N.ttlInitial,
      techFields: [
        ['MAC destino', `${N.routerIf1.mac} (Coincide)`],
        ['FCS', 'Válido ✓']
      ],
      duration: D.headerOp,
      animType: 'router_strip_eth'
    },
    {
      id: 10,
      device: 'ROUTER',
      deviceLabel: 'ROUTER',
      layer: 3,
      phase: 'ROUTING',
      phaseLabel: 'Enrutamiento (Router)',
      title: 'Consulta de tabla de enrutamiento',
      description:
        'El router consulta la dirección IP de destino, selecciona la interfaz de salida y prepara el paquete para continuar su recorrido.',
      input: `Paquete IP destino ${N.pc2.ip}`,
      process: 'Tabla de rutas → Interfaz 2, TTL 64→63, checksum IPv4',
      output: 'Paquete listo para Red 2 (IPs intactas)',
      structure: ['IP', 'TCP', 'DATOS'],
      packetLabel: 'PAQUETE (TTL: 63)',
      ttl: N.ttlAfterRouter,
      techFields: [
        ['Ruta elegida', '192.168.2.0/24 → Interfaz 2'],
        ['IPs (sin cambio)', `${srcIp} → ${N.pc2.ip}`],
        ['TTL', '64 → 63 (Checksum actualizado)']
      ],
      duration: D.routing,
      animType: 'router_route_ip'
    },
    {
      id: 11,
      device: 'ROUTER',
      deviceLabel: 'ROUTER',
      layer: 2,
      phase: 'ROUTING',
      phaseLabel: 'Enrutamiento (Router)',
      title: 'Nueva trama Ethernet (Red 2)',
      description:
        'El router genera una nueva trama adaptada al enlace de salida. Las direcciones MAC cambian, mientras que las IP de origen y destino se mantienen.',
      input: 'Paquete IP (TTL 63)',
      process: 'Nuevo encabezado Ethernet + nuevo FCS',
      output: 'Nueva trama dirigida a PC2',
      structure: ['ETHERNET', 'IP', 'TCP', 'DATOS', 'FCS'],
      packetLabel: 'NUEVA TRAMA',
      ttl: N.ttlAfterRouter,
      techFields: [
        ['MAC origen (Router If2)', N.routerIf2.mac],
        ['MAC destino (PC2)', N.pc2.mac],
        ['Cambio clave', 'MACs nuevas / IPs iguales']
      ],
      duration: D.headerOp,
      animType: 'router_new_eth'
    },
    {
      id: 12,
      device: 'ROUTER',
      deviceLabel: 'ROUTER',
      layer: 1,
      phase: 'TRANSMISSION_TO_RECEIVER',
      phaseLabel: 'Transmisión física',
      title: 'Reenvío físico hacia PC2',
      description:
        'La nueva trama se transmite físicamente hacia el dispositivo destinatario.',
      input: 'Nueva trama Ethernet',
      process: 'Conversión a señales por cable de Red 2',
      output: 'Pulsos viajando hacia PC2',
      structure: ['BITS'],
      packetLabel: 'BITS (Hacia PC2)',
      ttl: N.ttlAfterRouter,
      techFields: [
        ['Medio', 'Cable Ethernet (Red 2)'],
        ['Destino físico', 'PC2 (Oficina Der)']
      ],
      duration: D.cable,
      animType: 'tx_router_to_pc2'
    },

    // ==================== PC2: DESENCAPSULACIÓN (Pasos 13-19) ====================
    {
      id: 13,
      device: 'PC2',
      deviceLabel: 'PC2',
      layer: 1,
      phase: 'DECAPSULATION',
      phaseLabel: 'Desencapsulación',
      title: 'Recepción física en PC2',
      description:
        'PC2 recibe las señales eléctricas del cable, recupera los bits y reconstruye la trama Ethernet.',
      input: 'Pulsos físicos desde Red 2',
      process: 'Recuperación de bits',
      output: 'Trama Ethernet reconstruida',
      structure: ['ETHERNET', 'IP', 'TCP', 'DATOS', 'FCS'],
      packetLabel: 'TRAMA',
      ttl: N.ttlAfterRouter,
      techFields: [
        ['Dispositivo', 'PC2 (Oficina Der)'],
        ['Estado', 'Señales recibidas ✓']
      ],
      duration: D.headerOp,
      animType: 'pc2_rx_phy'
    },
    {
      id: 14,
      device: 'PC2',
      deviceLabel: 'PC2',
      layer: 2,
      phase: 'DECAPSULATION',
      phaseLabel: 'Desencapsulación',
      title: 'Verificación de enlace y retiro',
      description:
        'PC2 comprueba que la dirección MAC de destino le corresponde, valida el FCS y retira la cabecera Ethernet y el FCS.',
      input: 'Trama Ethernet',
      process: 'Validación MAC destino + FCS ✓ y desencapsulación',
      output: 'Paquete IP',
      structure: ['IP', 'TCP', 'DATOS'],
      packetLabel: 'PAQUETE',
      ttl: N.ttlAfterRouter,
      techFields: [
        ['MAC destino', `${N.pc2.mac} (Es PC2 ✓)`],
        ['FCS', 'Válido ✓']
      ],
      duration: D.headerOp,
      animType: 'pc2_strip_eth'
    },
    {
      id: 15,
      device: 'PC2',
      deviceLabel: 'PC2',
      layer: 3,
      phase: 'DECAPSULATION',
      phaseLabel: 'Desencapsulación',
      title: 'Verificación de dirección IP',
      description:
        'PC2 compara la dirección IP de destino con su propia IP (192.168.2.20), confirma la coincidencia y retira la cabecera IP.',
      input: 'Paquete IP',
      process: 'Coincidencia IP destino ✓ y retiro de cabecera IP',
      output: 'Segmento TCP',
      structure: ['TCP', 'DATOS'],
      packetLabel: 'SEGMENTO',
      ttl: N.ttlAfterRouter,
      techFields: [
        ['IP destino', `${N.pc2.ip} (Coincide ✓)`],
        ['TTL recibido', String(N.ttlAfterRouter)]
      ],
      duration: D.headerOp,
      animType: 'pc2_strip_ip'
    },
    {
      id: 16,
      device: 'PC2',
      deviceLabel: 'PC2',
      layer: 4,
      phase: 'DECAPSULATION',
      phaseLabel: 'Desencapsulación',
      title: 'Procesamiento de segmento TCP',
      description:
        'PC2 identifica el puerto destino 8080, valida el orden del segmento y retira la cabecera TCP para entregar los datos.',
      input: 'Segmento TCP',
      process: 'Entrega al puerto 8080 y retiro de cabecera TCP',
      output: `Datos codificados (${hex})`,
      structure: ['DATOS'],
      packetLabel: 'DATOS',
      ttl: N.ttlAfterRouter,
      techFields: [
        ['Puerto destino', `${N.tcp.dstPort} ✓`],
        ['Secuencia', `SEQ ${N.tcp.seq} (Ordenado)`]
      ],
      duration: D.headerOp,
      animType: 'pc2_strip_tcp'
    },
    {
      id: 17,
      device: 'PC2',
      deviceLabel: 'PC2',
      layer: 5,
      phase: 'DECAPSULATION',
      phaseLabel: 'Desencapsulación',
      title: 'Asociación con sesión activa',
      description:
        'La capa de sesión asocia los datos recibidos con el contexto de comunicación activo entre ambas aplicaciones.',
      input: `Datos (${hex})`,
      process: 'Vinculación con sesión activa',
      output: 'Datos listos para decodificar',
      structure: ['DATOS'],
      packetLabel: 'DATOS (Sesión OK)',
      ttl: N.ttlAfterRouter,
      techFields: [
        ['Estado', 'Sesión activa ✓'],
        ['Entrega', 'Confirmada al diálogo']
      ],
      duration: D.session,
      animType: 'pc2_session_rx'
    },
    {
      id: 18,
      device: 'PC2',
      deviceLabel: 'PC2',
      layer: 6,
      phase: 'DECAPSULATION',
      phaseLabel: 'Desencapsulación',
      title: 'Decodificación UTF-8 a texto',
      description: `La capa de presentación convierte los bytes hexadecimales ${hex} nuevamente en caracteres legibles.`,
      input: hex,
      process: 'Decodificación UTF-8 inversa',
      output: `Texto recuperado: "${msg}"`,
      structure: ['DATOS'],
      packetLabel: `DATOS ("${msg}")`,
      ttl: N.ttlAfterRouter,
      techFields: [
        ['UTF-8 Hex', hex],
        ['Texto', `"${msg}"`]
      ],
      duration: D.presentation,
      animType: 'pc2_presentation_decode'
    },
    {
      id: 19,
      device: 'PC2',
      deviceLabel: 'PC2',
      layer: 7,
      phase: 'COMPLETED',
      phaseLabel: 'Completado',
      title: 'Mensaje recibido en aplicación',
      description:
        'La aplicación receptora interpreta y presenta al usuario el mensaje original.',
      input: `Texto: "${msg}"`,
      process: 'Presentación en la ventana de chat de PC2',
      output: `Mensaje "${msg}" recibido correctamente ✓`,
      structure: ['DATOS'],
      packetLabel: 'RECIBIDO ✓',
      ttl: N.ttlAfterRouter,
      techFields: [
        ['Mensaje', `"${msg}"`],
        ['Resultado', 'Recepción exitosa ✓']
      ],
      duration: D.final,
      animType: 'pc2_app_received'
    }
  ];
};

// Actualiza el mensaje personalizado calculando sus bytes reales UTF-8 y bits
window.updateOSIMessage = function (rawText) {
  const clean = (rawText || '').trim().slice(0, 12) || 'Hola';
  const bytes = Array.from(new TextEncoder().encode(clean));
  window.OSI_CONFIG.message = clean;
  window.OSI_CONFIG.hexBytes = bytes
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');
  window.OSI_CONFIG.sampleBits =
    bytes
      .slice(0, 2)
      .map((b) => b.toString(2).padStart(8, '0'))
      .join(' ') + (bytes.length > 2 ? '...' : '');
  window.buildOSISteps();
};

window.buildOSISteps();
