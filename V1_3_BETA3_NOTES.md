# GamesBasic V1.3 beta 3

Base: V1.3 beta 2, conservando V1.2 estable sin cambios.

## Correcciones
- Marcadores de 30 skins: corregido el recorte del sprite combinado 5 x 6. Antes el CSS seguía usando 5 x 3, por eso podían aparecer dos personajes a la vez.
- Las cartas no anunciadas ya no disparan un toast de pantalla. La respuesta es una animación corta únicamente sobre la carta tocada.
- Reflectividad visible sobre la imagen de cada carta mediante una capa dedicada `.lot-card-reflection`; ya no comparte `::after` con otros efectos y marcos.

## Animaciones
- Entrada escalonada de cartas al crear cartilla.
- Transición al intercambiar cartilla 1 / cartilla 2.
- Revelado de la carta actual cuando cambia.
- Pulso localizado al anunciar una carta presente en la cartilla.
- Rebote corto al colocar el marcador.
- Confirmación visual al tocar una carta ya marcada.
- Movimiento breve localizado al intentar marcar una carta todavía no anunciada.

## Rendimiento
Las animaciones modifican principalmente `transform`, `opacity` y `filter`, evitando relayouts de toda la página. Se respeta `prefers-reduced-motion`.
