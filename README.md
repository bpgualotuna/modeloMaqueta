# Visualización Modelo OSI - WebAR

Proyecto educativo en **Three.js + WebXR (`ARButton`)** que representa una maqueta 3D de una red de computadoras simplificada (3 PCs, 1 Router/Switch y 1 Servidor) y anima el viaje de un paquete de datos a través de las **7 capas del modelo OSI** desde **PC1** hasta **PC2**.

## Estructura del proyecto

- `index.html`: Estructura de la página, import map de Three.js y paneles de interfaz.
- `style.css`: Estilos responsivos (compatibles con escritorio, celular y `dom-overlay` en AR).
- `main.js`: Escena 3D, equipos de red, cables, etiquetas de capas OSI, timeline de animación y configuración WebXR.
- `README.md`: Instrucciones de ejecución y pruebas en celular.

## Cómo abrir el proyecto en la computadora

Como el proyecto usa **módulos ES6 (`type="module"`)**, debes abrirlo mediante un servidor local (no haciendo doble clic directo en `index.html`).

Elige cualquiera de estas opciones desde la carpeta del proyecto:

### Opción 1: Python
```bash
python -m http.server 8000
```
Luego abre en tu navegador: `http://localhost:8000`

### Opción 2: Node.js (`npx`)
```bash
npx serve .
```

### Opción 3: Extensión Live Server (VS Code / Cursor)
Haz clic derecho sobre `index.html` y selecciona **Open with Live Server**.

## Cómo probar el modo AR en el celular (Android Chrome)

> **Importante:** WebXR requiere **HTTPS** para activar la cámara en dispositivos móviles (excepto `localhost`).

1. **Requisitos en el celular:**
   - Android con **Google Chrome** actualizado.
   - Tener instalado **Servicios de Google Play para RA (ARCore)**.

2. **Publicar o exponer con HTTPS (elige la forma más fácil):**
   - **GitHub Pages / Netlify / Vercel:** Sube los 4 archivos a un repositorio y activa GitHub Pages (te da una URL `https://...` gratis en segundos).
   - **Túnel local rápido (para pruebas en clase):** Si corres el servidor local en el puerto `8000`, puedes crear un enlace HTTPS temporal con:
     ```bash
     npx localtunnel --port 8000
     ```
     o con `ngrok http 8000`.

3. **Abrir y usar en el celular:**
   - Abre la URL `https://...` en **Chrome** en tu celular Android.
   - Toca el botón **START AR** y concede permiso a la cámara.
   - La maqueta aparecerá escalada frente a ti.
   - Toca **Iniciar animación** para ver el recorrido completo:
     1. Bajada de capas en **PC1** (Aplicación → Física).
     2. Viaje por el cable hacia el **Router**.
     3. Procesamiento de capas **Enlace** y **Red** en el Router.
     4. Viaje por el cable hacia **PC2**.
     5. Subida de capas en **PC2** (Física → Aplicación).
     6. Mensaje final: **"Mensaje recibido correctamente"**.
   - Puedes pulsar **Reiniciar animación** las veces que necesites.
