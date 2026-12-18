# AEROLEBA · Planificador de vuelo

Aplicación web instalable (PWA) de planificación de vuelo VFR para pilotos y alumnos de AEROLEBA.
Se instala en ordenador, teléfono y tablet con su propio icono y funciona sin conexión.

## Publicarla en GitHub Pages (una sola vez, unos 5 minutos)

1. Entra en <https://github.com> y pulsa **New repository**.
   - Nombre: por ejemplo `aeroleba-vuelo`
   - Visibilidad: **Public**. Con una cuenta gratuita, GitHub Pages solo funciona con repositorios públicos. No hay ningún dato privado en estos archivos: los perfiles y las contraseñas viven en la cuenta de Google de la escuela.
   - Pulsa **Create repository**.
2. En el repositorio nuevo, pulsa **uploading an existing file** (o **Add file → Upload files**).
3. Arrastra **todo el contenido** de esta carpeta (no la carpeta en sí): `index.html`, `manifest.webmanifest`, `sw.js`, los iconos, `.nojekyll`, `README.md` y la carpeta `servidor-google`. Pulsa **Commit changes**.
   - Si `.nojekyll` no aparece al arrastrar (Windows y Mac a veces ocultan los archivos que empiezan por punto), no pasa nada: la app funciona igual.
4. Ve a **Settings → Pages**. En *Build and deployment*, Source: **Deploy from a branch**; Branch: **main** y carpeta **/ (root)**. Pulsa **Save**.
5. Espera 1 o 2 minutos y recarga esa página. Arriba aparecerá la dirección de la app, por ejemplo:
   `https://TU-USUARIO.github.io/aeroleba-vuelo/`

## Instalarla en cada dispositivo

- **Ordenador (Chrome o Edge):** abre la dirección y pulsa el icono de instalar ⊕ de la barra de direcciones, o en la app: menú ☰ → *Instalar en este dispositivo*.
- **Android:** abre la dirección en Chrome → menú ⋮ → *Instalar aplicación*.
- **iPhone / iPad:** abre la dirección en **Safari** → botón Compartir → *Añadir a pantalla de inicio*.

## Actualizar la app

Sube los archivos nuevos al repositorio con **Add file → Upload files**: se sustituyen los que tengan el mismo nombre.
Cada dispositivo descarga la versión nueva solo y la aplica la siguiente vez que se abre la app.

## Inicio de sesión y perfiles

- Cada usuario entra con su correo y su contraseña. Los perfiles de pilotos y aviones, con sus PDF, se guardan en la hoja y en el Drive de la cuenta de Google de la escuela.
- Los vuelos, las rutas y la meteo se guardan solo en el dispositivo de cada usuario.
- El servidor de Google se instala una vez siguiendo `servidor-google/LEEME_instalacion.md`.

## Meteorología y espacios aéreos

GitHub Pages solo sirve archivos: no ejecuta PHP. Por eso esta versión no lleva `wx.php`.
La app descarga los METAR y TAF a través de réplicas públicas, y los espacios aéreos directamente del servicio de ENAIRE.
Si algún día no cargan, puedes seguir usando el PDF oficial de AEMET como siempre.
