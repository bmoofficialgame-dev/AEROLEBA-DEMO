# AEROLEBA · Planificador de vuelo

Aplicación web de la escuela **AEROLEBA** para planificar vuelos y gestionar los perfiles de pilotos y aviones.

- **`index.html`**: toda la aplicación en un solo archivo (funciona también abierta directamente desde el ordenador).
- **`manifest.webmanifest`, `sw.js`, `apple-touch-icon.png`, `icons/`**: permiten *instalar* la app en móvil, tablet u ordenador y abrirla sin conexión cuando se sirve desde una web (GitHub Pages).
- **`apps-script/`**: el servidor de perfiles (Google Apps Script) que vive en la hoja de Google de la escuela. **No se ejecuta en GitHub**: está aquí solo como copia y control de versiones.

```
aeroleba-vuelo/
├── index.html              ← la app
├── manifest.webmanifest    ← datos para instalarla (nombre, colores, iconos)
├── sw.js                   ← service worker (uso sin conexión)
├── apple-touch-icon.png    ← icono para iPhone / iPad
├── icons/                  ← iconos 192 y 512 px
├── apps-script/
│   ├── Code.gs             ← servidor de perfiles
│   └── appsscript.json     ← ajustes del proyecto de Apps Script
├── .nojekyll               ← GitHub Pages sirve los archivos tal cual
└── .gitignore
```

## 1. Publicar la app con GitHub Pages

1. Crea un repositorio nuevo en GitHub (por ejemplo `aeroleba-vuelo`).
   > En una cuenta gratuita, GitHub Pages solo funciona con repositorios **públicos**. El código no contiene contraseñas ni datos de pilotos: esos viven en la hoja de Google.
2. Sube todos los archivos de esta carpeta (botón **Add file → Upload files**, o con git; ver abajo).
3. Ve a **Settings → Pages**, en *Build and deployment* elige **Deploy from a branch**, rama **main**, carpeta **/ (root)** y pulsa **Save**.
4. Al cabo de un minuto la app estará en `https://<tu-usuario>.github.io/aeroleba-vuelo/`.

Con git desde la terminal:

```bash
cd aeroleba-vuelo
git init -b main
git add .
git commit -m "Primera versión de AEROLEBA Vuelo"
git remote add origin https://github.com/<tu-usuario>/aeroleba-vuelo.git
git push -u origin main
```

## 2. Instalar el servidor de perfiles (Google Apps Script)

Hazlo con la cuenta de Google dedicada de la escuela:

1. Crea una hoja de cálculo nueva en Google Sheets.
2. **Extensiones → Apps Script**. Borra el contenido de `Código.gs` y pega el de [`apps-script/Code.gs`](apps-script/Code.gs). Guarda.
3. Vuelve a la hoja y recárgala. Aparecerá el menú **AEROLEBA Vuelo**:
   1. **1 · Instalar (pestañas y carpetas)**.
   2. **2 · Crear administrador**.
4. En Apps Script: **Implementar → Nueva implementación → Aplicación web**
   - *Ejecutar como*: **Yo**
   - *Quién tiene acceso*: **Cualquier usuario**
5. Copia la dirección que termina en `/exec` (también la ves en el menú **AEROLEBA Vuelo → Ver la dirección del servidor**).
6. Abre la app → pantalla de inicio de sesión → **Conectar con el servidor** y pega esa dirección.

> Cada vez que cambies `Code.gs` tienes que ir a **Implementar → Gestionar implementaciones → editar → Versión: nueva** para que la app use el código nuevo (la dirección `/exec` no cambia).

## 3. Publicar una versión nueva de la app

1. Sustituye `index.html` por el nuevo (mantén el nombre `index.html`).
2. En `sw.js`, cambia `const VERSION = 'aeroleba-v1';` por `aeroleba-v2`, `v3`…
3. Sube los cambios. Quien tenga la app instalada verá el aviso *«Hay una versión nueva»* y se aplicará al volver a abrirla.

## Privacidad

- En este repositorio **no** hay datos personales: los perfiles, contraseñas (cifradas) y PDF están en la hoja y en el Drive de la escuela.
- No subas nunca exportaciones de la hoja, PDF de pilotos ni copias de seguridad (el `.gitignore` ya bloquea `*.xlsx`, `*.csv` y `*.pdf`).
