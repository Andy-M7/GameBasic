# GamesBasic V1.1 beta

Esta carpeta fue creada como copia de la V1 estable. La V1 no se modifica.

## Cambios
- Chat personal global accesible desde el menú y desde Lotería.
- Mensajes personales solo se confirman/guardan si el amigo responde en línea; si no, se muestra modal y no se envía.
- Código de amigo basado en el ID local de GamesBasic; se pueden agregar amigos manualmente o desde la lista de jugadores de Lotería.
- Chat de sala sigue siendo temporal y recuperable solo mientras la partida sigue viva; privados fuera de la recuperación pública.
- Navegación inferior móvil: Juegos / Chat / Market. Perfil y fullscreen permanecen solo arriba.
- Market global con personajes y marcos, compra/selección con monedas y soporte para recompensas.
- Lotería otorga 25 monedas al ganador local por ronda validada.
- Sprite de personajes preparado para 10 personajes: 462x581 por celda, 5x2, total 2310x1162.
- Personaje seleccionado en Market se usa como marcador de la cartilla; si el sprite aún no existe, se muestra un frijol de respaldo.
- Lotería admite 1 o 2 cartillas por jugador, definido por el host al crear la sala.
- Con 2 cartillas: vista superpuesta/intercambiable o vista paralela reducida.
- Validación de ganador identifica la cartilla (`boardId`). Un jugador recibe un solo premio por ronda aunque ambas cartillas completen.
- Editor de avatar con vista previa circular, arrastre y zoom antes de guardar.
- Soporte preparado para `Assets/img/profile-frames.png` (8 marcos, 4x2, 256x256 por celda).
- Icono de chat reemplazado por una burbuja verde amigable con tres puntos.
- Avisos y confirmaciones usan modales internos, compatibles con fullscreen; no se añadieron `window.alert/confirm/prompt`.

## Assets opcionales
Ver `Assets/img/SPRITES_README.txt`.
