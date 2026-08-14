# GamesBasic V1.2 beta

V1 estable no fue modificada. Esta versión continúa desde V1.1 beta.

## Cambios
- Lotería ya no termina al agotarse las 54 cartas sin ganador; queda abierta para marcar y reclamar.
- Aviso modal LOTERÍA dorado al completar una cartilla.
- Historial de cartas salidas (número + nombre).
- Registro y modal de victorias.
- Market con 15 personajes transparentes y marcos de carta CSS reflectivos.
- Personajes: 462x581 por celda, sprite 5x3, runtime WebP transparente.
- ID largo queda interno; se muestra ID corto y el chat permite agregar por nombre de usuario.
- Chat personal mantiene la regla: si el amigo no está conectado, el mensaje no se guarda como enviado.
- Tres temas: Clásico V1, Neón y Claro (+ opción sistema).
- Tres densidades responsive: Compacto, Clásico V1 y Cómodo.
- Mantenimiento de almacenamiento diferido y límites de historial para reducir carga y uso local.
- Inicio del menú y Lotería más rápido: tareas de mantenimiento y sprites pesados se cargan después de mostrar la interfaz.
- Recuperación defensiva del perfil si se pierde el puntero de localStorage pero IndexedDB conserva los datos.

## Nota de chat por nombre
Sin backend no existe un directorio global que garantice nombres únicos. En esta beta, la búsqueda usa el nombre como dirección PeerJS cuando es posible. Si dos usuarios usan exactamente el mismo nombre, uno puede necesitar cambiarlo; el ID interno sigue siendo la identidad real.
