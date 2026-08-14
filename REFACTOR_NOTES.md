# GamesBasic — refactor móvil

Versión preparada sobre el proyecto entregado.

## Cambios principales

- Menú principal reorganizado con apariencia de app móvil, cabecera compacta, navegación inferior y botón de pantalla completa.
- Sistema global de modales con iconos para avisos, confirmaciones y entradas de datos. No se depende de `window.alert`, `window.confirm` ni `window.prompt`.
- Pantalla completa centralizada en `config/ui/FullscreenUI.js`; si el navegador no la permite, se informa mediante modal.
- CSS de Lotería dividido por responsabilidad. `loteria-ux.css` dejó de ser un archivo monolítico.
- JavaScript de Lotería organizado en `app/`, `config/`, `core/`, `controllers/` y `ui/`.
- Sprite actual de Lotería: `Loteria/img/loteria.png`, 736×1104, 54 cartas en 9×6 con recortes configurados en `js/config/loteria.config.js`.
- Tablero móvil reducido y centrado; carta anunciada se muestra en un contenedor independiente y mayor.
- Estado de conexión: verde conectado, ámbar reconectando, rojo desconectado.
- Acciones de sala compactas mediante iconos: jugadores, host y salir.
- Jugadores y controles del host se muestran como paneles flotantes, sin empujar el tablero.
- Chat de sala convertido en burbuja flotante arrastrable. Sus mensajes son temporales y no se escriben en IndexedDB.
- Chat público de sala puede recuperar historial mientras la sesión siga viva; los mensajes privados no se incluyen en recuperación pública.
- Al salir de la sala se limpia el historial temporal local.
- Marcado del tablero es irreversible durante la ronda. Se dejó preparado un marcador visual y la configuración para un futuro `markers.png` de 10 marcadores.
- Archivos grandes de backup se conservaron funcionalmente sin reestructurar su lógica.

## Estructura de marcadores preparada

`Loteria/img/markers.png`

- 640×256 px
- 5 columnas × 2 filas
- 10 marcadores
- cada celda 128×128 px
- PNG transparente

El archivo puede añadirse después; por ahora el tablero usa un marcador visual de respaldo.

## Preparado pero no activado todavía

- Hasta 2 cartillas por jugador está definido en configuración, pero el flujo de registro/validación de ganador continúa usando una cartilla activa. Activar dos requiere registrar y validar cada `boardId` de forma independiente para mantener la integridad de la partida.
- El chat personal persistente está separado conceptualmente del chat de sala, pero no se implementó mensajería personal entre dispositivos fuera de una sala porque requiere un backend/ruteo persistente. El store `chats` queda libre para esa función futura.

## Validaciones realizadas

- Sintaxis de todos los `.js` validada con Node.
- Imports relativos comprobados: sin rutas faltantes.
- CSS parseado: sin errores de sintaxis.
- Rutas locales `src`/`href` de HTML comprobadas.
- Sprite confirmado en 736×1104 y los 54 recortes están dentro de los límites de la imagen.
- Ningún archivo de código/CSS supera 600 líneas salvo los dos módulos de backup que se conservaron intencionalmente.
