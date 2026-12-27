# Sonic.exe Survival - servidor inicial

Servidor WebSocket básico para salas de hasta 20 jugadores.

## Incluye
- Crear salas públicas o privadas.
- Buscar salas públicas.
- Unirse mediante código.
- Transferencia automática del dueño cuando sale.
- Chat de texto por sala.
- Inicio de partida solo por el dueño.
- Ruta `/health` para comprobar el estado del servicio.

## Publicar en Render
1. Sube todos los archivos de esta carpeta a la raíz del repositorio GitHub.
2. En Render, crea un servicio nuevo desde ese repositorio.
3. Render puede detectar `render.yaml`; confirma la configuración.
4. Cuando termine el despliegue, abre `https://TU-SERVICIO.onrender.com/health`.
5. Para WebSocket, usa `wss://TU-SERVICIO.onrender.com`.

## Mensajes WebSocket iniciales
Enviar JSON:
- `{"type":"create_room","name":"Jugador","isPublic":true}`
- `{"type":"list_rooms"}`
- `{"type":"join_room","code":"CODIGO","name":"Jugador"}`
- `{"type":"chat","text":"Hola"}`
- `{"type":"start_match"}`
- `{"type":"leave_room"}`

Este es un servidor inicial de salas y chat. Todavía no integra el movimiento, las partidas ni la lógica del juego, y no está publicado ni probado con el juego.
