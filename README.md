# Cuentas de obra

Aplicación para llevar los costos y las cantidades de una obra: foto al recibo, voz o a mano. Funciona sin cuenta y sin internet; las cuentas quedan en el equipo de cada persona.

**Abrir la aplicación:** https://steven642.github.io/Cuentas-de-obra/

## Instalar

- **iPhone (Safari):** abre la dirección, toca Compartir y luego **Agregar a inicio**.
- **Android (Chrome):** abre la dirección, toca el menú ⋮ y luego **Instalar aplicación**.
- **Android, con el archivo APK:** [descárgalo](https://steven642.github.io/Cuentas-de-obra/Cuentas-de-obra.apk) y tócalo para instalar. En cada celular usa solo una: la página o el APK, porque no comparten las cuentas.
- **Computador (Chrome o Edge):** abre la dirección y toca el icono de instalar en la barra.

La primera vez necesita internet para bajar el lector de recibos (unos 22 MB). Después funciona sin conexión.

## Qué hace

- Lee recibos dentro del equipo, sin enviar la foto a nadie, y pide confirmar cada precio antes de guardar.
- Separa gastos por tipo, parte de la obra y acabado. Avisa cuando el presupuesto llega al 85 %.
- Cada gasto lleva quién lo pidió, quién lo anotó, la hora y la foto. Los que pasan de un tope necesitan un PIN o quedan por aprobar.
- Si en un día, semana, quincena o mes se gasta más de lo fijado, arma un informe para enviar.
- Lleva bodega, asistencia, adelantos, nómina, contratos y diario de obra.
- Saca Excel con fórmulas, resumen en PDF y copias de seguridad.

Revisa siempre los valores leídos: ningún lector acierta siempre.

## Código

`npm install`, `node construir.mjs` y `npm test`. La guía completa está en [GUIA.md](GUIA.md).

| Carpeta | Contenido |
|---|---|
| `src` | Código de la aplicación |
| `publico` | Página lista para publicar (rama `gh-pages`) |
| `android` | Proyecto del APK |
| `pruebas` | Pruebas del lector, las frases y el PDF |

Los componentes de terceros y sus licencias están en `src/licencias.txt` y `publico/licencias.txt`.
