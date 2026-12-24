# Cuentas de obra: guía

Lleva costos y cantidades de obra con foto al recibo, voz o a mano. Funciona sin cuenta y sin internet: todo queda en el celular.

## 1. Instalar en Android

1. Envía el archivo `Cuentas-de-obra-3.0.0.apk` al celular (WhatsApp, cable o Drive) y tócalo.
2. Android pregunta si permites instalar desde esa aplicación. Acepta y toca **Instalar**.
3. Si Play Protect dice que no conoce la aplicación, es porque no viene de la tienda. No lo apagues: abre los detalles e instala de todas formas.

Sirve desde Android 7. Pide un solo permiso, internet, que hoy no usa: queda listo por si después activas la nube.

**Para actualizar**, instala el archivo nuevo encima. No desinstales la anterior: al desinstalar se borran las cuentas de ese celular.

## 2. iPhone y computador

En iPhone no se puede instalar un APK. Se usa la misma aplicación desde una página web (paso 6):

- **iPhone (Safari):** Compartir, Agregar a inicio.
- **Computador (Chrome o Edge):** icono de instalar en la barra de dirección.

## 3. El primer día

1. Escribe tu nombre y toca **Empezar**. Crea la obra.
2. **Foto al recibo:** la aplicación lo lee dentro del celular y te pide confirmar cada precio antes de guardar. Una foto de lado o al revés también sirve.
3. **Quién vino hoy:** anota a los trabajadores una vez. Después solo tocas quién vino, y la nómina se suma sola.
4. **Presupuesto:** pon cuánto piensas gastar en cada tipo. Avisa desde el 85 %.

## 4. No perder las cuentas

- La aplicación de Android guarda sola una copia al día, sin fotos, en **Descargas, Cuentas de obra**.
- Una vez por semana guarda una copia completa, con fotos: **Descargar Excel, Copia de seguridad, Guardar copia**. Envíatela por correo o WhatsApp.
- Para pasar las cuentas a otro celular, envía esa copia. Allá se abre con la aplicación o con **Traer una copia**. Si los dos anotaron cosas, se juntan: de cada gasto queda la versión más nueva.

Dos celulares sin nube no se ven entre sí en vivo; se ponen al día al pasarse la copia.

## 5. Qué hace

Gastos con foto, voz o a mano; tipos, partes de la obra y acabados; periodos; presupuesto con avisos al 85 % y al 100 %; bodega y para cuántos días alcanza un material; asistencia, adelantos y nómina; contratos con garantía; comparador de precios por proveedor; diario con fotos y clima; resumen por WhatsApp o PDF; Excel con fórmulas; historial de todo y papelera.

## 6. La página web

Está en https://steven642.github.io/Cuentas-de-obra/ y sale de la rama `gh-pages` del repositorio, que es una copia de `publico`. La página no lleva ninguna cuenta: cada persona guarda las suyas en su equipo.

Si no abre, entra al repositorio en **Settings, Pages** y elige **Deploy from a branch**, rama `gh-pages`, carpeta `/ (root)`.

## 7. Nube, opcional

Hace falta solo para que varios equipos vean lo mismo al instante. Se hace una vez, desde un computador, en console.firebase.google.com (gratis, plan Spark):

1. Crea el proyecto. En **Authentication** activa Google y Correo electrónico/contraseña, y agrega tu dirección en Authorized domains.
2. Crea **Firestore Database** en modo producción (`southamerica-east1`). En **Reglas** pega todo `firestore.rules` y publica. Sin este paso no abre.
3. Registra una app web y copia sus datos en `publico/config.js`. No son secretos.
4. Para leer con Gemini: activa **AI Logic** con la API gratuita, crea una clave web de reCAPTCHA, regístrala en **App Check** y cópiala en `appCheck`. Si no lo haces, lee el mismo equipo.
5. Completa los datos resaltados de `src/privacidad.html`.

Límites del plan gratis: 1 GB guardado, 50.000 lecturas y 20.000 escrituras al día.

## 8. Cambiar algo en el código

- `npm install` y `node construir.mjs` arman `publico` (página e instalable) y `claude` (versión para Claude) a partir de `src`.
- `npm test` corre las pruebas del lector, las frases y el PDF.
- `android/armar.sh LLAVE.jks SALIDA.apk` arma y firma el APK en Ubuntu. La clave va en la variable `OBRA_CLAVE`.

La llave de firma no va en el repositorio. Sin ella, Android no acepta una actualización encima de la instalada. Guárdala en privado y no la compartas.

## 9. Lo que no se ha probado

Se probó en navegadores reales y con un Android simulado. Falta probar en celulares reales, con recibos de papel reales, con el Gemini real y con el botón de entrar con Google. Revisa siempre los valores leídos antes de guardar.
