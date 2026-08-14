# GamesBasic V1.3 beta 2

Base: V1.2 estable. Esta copia no modifica la versión estable.

## Correcciones
- Restaurados `bindPlayers`, `bindHost`, `togglePopup` y `closePopup` en `LoteriaMobileUI`.
- Eliminado únicamente el control redundante de volver desde la cabecera de Lotería.
- Conservado el botón de salida de sala con icono SVG.
- Market conserva las 30 skins (15 piedras + 15 frijoles).
- Si una compra falla por saldo insuficiente, al cerrar el aviso se reconstruye el Market en la misma pestaña.
- Los marcos de perfil tienen nombres propios y previsualizaciones diferenciadas.
- Los marcos seleccionados se aplican al avatar real y tienen brillo/animación ligera.
- Los marcos de cartas conservan su previsualización reflectiva.

## Validación realizada
- Sintaxis JavaScript con `node --check`.
- Verificación de imports relativos existentes.
- Verificación de rutas locales en HTML.
- Verificación de balance de llaves CSS.
- Verificación de métodos críticos de `LoteriaMobileUI`.
- Verificación de que ningún JS/CSS nuevo supera 600 líneas, salvo módulos de backup heredados.
