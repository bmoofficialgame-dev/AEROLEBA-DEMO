# Conectar AEROLEBA Vuelo con Google (unos 10 minutos, solo una vez)

Hace falta **una cuenta de Google solo para la app** (por ejemplo `aeroleba.app@gmail.com`).
En esa cuenta se guardan la hoja con los perfiles y las carpetas de Drive con los PDF.

## 1. Crear la hoja
1. Entra en Google con la cuenta de la escuela y abre <https://sheets.new>.
2. Ponle de nombre **AEROLEBA Vuelo · Perfiles**.

## 2. Pegar el servidor
1. En la hoja: menú **Extensiones → Apps Script**.
2. Borra todo lo que haya en `Código.gs` y pega el contenido entero del archivo **Code.gs** de esta carpeta.
3. Pulsa el icono de guardar (💾).

## 3. Implementarlo como aplicación web
1. Arriba a la derecha: **Implementar → Nueva implementación**.
2. En el engranaje ⚙ elige **Aplicación web**.
3. Rellena:
   - Ejecutar como: **Yo** (la cuenta de la escuela)
   - Quién tiene acceso: **Cualquier usuario**
4. Pulsa **Implementar** y luego **Autorizar acceso**. Google avisará de que la app «no está verificada»:
   pulsa **Configuración avanzada → Ir a … (no seguro)** y **Permitir**. Es normal: la app eres tú.
5. Copia la **URL de la aplicación web** (termina en `/exec`). Es la dirección del servidor.

> «Cualquier usuario» solo significa que la app puede llamar al servidor sin cuenta de Google.
> Sin un correo y una contraseña válidos el servidor no da ningún dato.

## 4. Instalar y crear el administrador (desde la hoja, no desde Apps Script)
1. Vuelve a la **pestaña del navegador donde está la hoja de cálculo** (no la de Apps Script) y pulsa **F5** para recargarla.
2. Espera unos segundos: en la barra de menús de arriba (Archivo, Editar, Ver, Insertar… Extensiones, Ayuda) aparece un menú nuevo al final llamado **AEROLEBA Vuelo**.
3. Pulsa **AEROLEBA Vuelo → 1 · Instalar (pestañas y carpetas)**.
   - La primera vez Google pide permiso: **Continuar → elige la cuenta → Configuración avanzada → Ir a … (no seguro) → Permitir**. Si después no pasa nada, vuelve a pulsar *1 · Instalar*.
   - Al terminar sale el mensaje «Instalado». Abajo en la hoja verás las pestañas **Pilotos** y **Aviones**, y en Drive las carpetas **Pilotos** y **Aviones**.
4. Pulsa **AEROLEBA Vuelo → 2 · Crear administrador**. Salen cuatro ventanitas, una detrás de otra:
   1. tu nombre completo,
   2. el correo con el que vas a entrar en la app (puede ser cualquiera tuyo; no tiene que ser el de la cuenta de la escuela),
   3. la contraseña que usarás en la app (mínimo 6 caracteres),
   4. la misma contraseña otra vez, para comprobar que no hay errores.
   Al terminar verás «Administrador creado» y tu nombre aparecerá como primera fila de la pestaña **Pilotos**.

## 5. Entrar en la app
1. Abre la app. En la pantalla de acceso, en «Conectar con el servidor de la escuela», pega la dirección `/exec` y pulsa **Probar y guardar**.
2. Entra con el correo y la contraseña de administrador.
3. Si en tu dispositivo ya había pilotos o aviones, la app te ofrecerá subirlos a Google.

Envíame la dirección `/exec` y la dejo puesta dentro de la app: así alumnos e instructores no tendrán que pegarla nunca.

## Uso diario (administrador)
- **Nuevo piloto**: rellena el *Email (acceso a la app)* (campo 4) y pulsa **Poner contraseña** en «Acceso a la aplicación».
- **Inhabilitar**: casilla abajo a la izquierda de cada piloto o avión. No borra nada: solo impide entrar o elegirlo para un vuelo.
- **Cuenta bloqueada** (5 intentos fallidos): aparece en rojo en su perfil, con el botón **Reactivar cuenta**.
- Todo se sube solo en segundo plano. El indicador de la nube, arriba, dice si queda algo pendiente.

## Emergencias desde la hoja (menú AEROLEBA Vuelo)
- **Cambiar la contraseña de un usuario**: también sirve si el administrador olvida la suya.
- **Reactivar una cuenta bloqueada**.
- **Ver la dirección del servidor**.

## Si algún día cambias Code.gs
Usa **Implementar → Gestionar implementaciones → ✎ → Versión: Nueva versión**. Así se mantiene la misma dirección `/exec`.

## Qué se guarda y dónde
| Dónde | Qué |
|---|---|
| Hoja, pestaña *Pilotos* | Un piloto por fila: nombre, rol, correo, DNI, teléfonos, licencias, caducidades, estado, carpeta de Drive |
| Hoja, pestaña *Aviones* | Un avión por fila: matrícula, modelo, equipos, combustible, MTOW, caducidades, estado, carpeta de Drive |
| Pestañas ocultas *Accesos* y *Sesiones* | Contraseñas cifradas (nunca en claro), intentos fallidos y sesiones abiertas |
| Drive: Pilotos/*Nombre completo* | PDF de cada piloto |
| Drive: Aviones/*Matrícula* | PDF de cada avión |
| Solo en cada dispositivo | Vuelos, rutas, meteo, NOTAM y dosieres |

Las columnas «Datos 1, 2…» guardan el perfil completo para la app (performance, masa y centrado…). No las edites a mano: los cambios se hacen desde la app.
