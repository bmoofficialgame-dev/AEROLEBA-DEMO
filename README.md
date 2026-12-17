# Aeroleba · Planificador de vuelo

Aplicación web instalable (PWA) de planificación de vuelo de Aeroleba, Escuela Andaluza de Pilotos.
Es una página única (`index.html`) que funciona en el navegador, se puede instalar en móvil, tablet
u ordenador y sigue funcionando sin conexión (salvo las consultas en línea, como la meteorología).

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `index.html` | La aplicación completa |
| `manifest.webmanifest` | Nombre, colores e iconos de la app instalada |
| `sw.js` | Service worker: uso sin conexión y actualizaciones |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Iconos de la app |
| `.nojekyll` | Indica a GitHub Pages que sirva los archivos tal cual |

## Publicar con GitHub Pages

1. Sube todos estos archivos a la raíz del repositorio (rama `main`).
2. En GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
   rama `main`, carpeta `/ (root)`, y pulsa **Save**.
3. Al cabo de un minuto la app estará en `https://<tu-usuario>.github.io/<nombre-del-repo>/`.

## Instalar

- **Android / Chrome / Edge:** abre la dirección y elige *Instalar aplicación* en el menú (⋮),
  o usa la opción *Instalar en este dispositivo* del menú de la propia app.
- **iPhone / iPad (Safari):** botón *Compartir* → *Añadir a pantalla de inicio*.

## Publicar una versión nueva

1. Sustituye `index.html` por la versión nueva.
2. En `sw.js`, sube el número de `VERSION` (por ejemplo de `'v1'` a `'v2'`).
3. Sube ambos cambios. Los dispositivos con la app instalada verán el aviso
   «Hay una versión nueva» y la aplicarán al volver a abrirla.
