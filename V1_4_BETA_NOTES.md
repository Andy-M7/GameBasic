# GamesBasic V1.4 beta 1

Base: V1.3 estable (Beta 3). La estable no fue modificada.

## Chat personal / amigos
- Agregar amigos por nombre de usuario (`@usuario` o `usuario`).
- Agregar amigos por ID corto GamesBasic (`GB-XXXXXX`).
- Los amigos se guardan en IndexedDB y siguen incluidos en el respaldo de chats.
- Se mantiene un alias P2P adicional por ID corto para poder contactar al mismo perfil aunque cambie el nombre de usuario después de haberlo vinculado.
- El contacto se actualiza con nombre, ID corto e ID interno cuando ambos usuarios llegan a conectarse.
- Nuevo botón para eliminar amigo desde la cabecera de su conversación.
- Al eliminar se pide confirmación y también se elimina la conversación local asociada.
- Los mensajes continúan enviándose solo si el otro usuario está conectado.

## Limitación P2P
El ID corto es un alias local/P2P y no un registro global de servidor. Sin backend no se puede garantizar al 100% la unicidad mundial de un ID corto o un nombre. El ID interno sigue siendo la identidad persistente del perfil cuando ya fue intercambiado entre ambos dispositivos.
