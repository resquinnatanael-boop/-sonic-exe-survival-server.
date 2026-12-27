const http = require("http");
const { WebSocketServer, WebSocket } = require("ws");

const PORT = Number(process.env.PORT || 3000);
const MAX_PLAYERS = 20;
const rooms = new Map();
const clients = new Map();

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code;
  do {
    code = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  } while (rooms.has(code));
  return code;
}

function send(ws, type, data = {}) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type, ...data }));
}

function roomSnapshot(room) {
  return {
    code: room.code,
    isPublic: room.isPublic,
    ownerId: room.ownerId,
    started: room.started,
    players: [...room.players.values()].map(p => ({
      id: p.id, name: p.name, isOwner: p.id === room.ownerId
    }))
  };
}

function broadcast(room, type, data = {}) {
  const payload = JSON.stringify({ type, ...data });
  for (const player of room.players.values()) {
    if (player.ws.readyState === WebSocket.OPEN) player.ws.send(payload);
  }
}

function leaveRoom(ws) {
  const state = clients.get(ws);
  if (!state || !state.roomCode) return;
  const room = rooms.get(state.roomCode);
  clients.set(ws, { ...state, roomCode: null });
  if (!room) return;
  room.players.delete(state.playerId);
  if (room.players.size === 0) {
    rooms.delete(room.code);
    return;
  }
  if (room.ownerId === state.playerId) {
    room.ownerId = room.players.keys().next().value;
    broadcast(room, "owner_changed", { ownerId: room.ownerId });
  }
  broadcast(room, "player_left", { playerId: state.playerId, room: roomSnapshot(room) });
}

function joinRoom(ws, room, name) {
  if (room.started) return send(ws, "error", { message: "La partida ya comenzó." });
  if (room.players.size >= MAX_PLAYERS) return send(ws, "error", { message: "La sala está llena (máximo 20)." });
  const playerId = "p_" + Math.random().toString(36).slice(2, 10);
  const safeName = String(name || "Jugador").trim().slice(0, 18) || "Jugador";
  room.players.set(playerId, { id: playerId, name: safeName, ws });
  clients.set(ws, { playerId, roomCode: room.code });
  send(ws, "joined", { playerId, room: roomSnapshot(room) });
  broadcast(room, "room_updated", { room: roomSnapshot(room) });
}

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ ok: true, service: "sonic-exe-survival-server", rooms: rooms.size }));
  }
  res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
  res.end("Sonic.exe Survival server is running. WebSocket endpoint: /");
});

const wss = new WebSocketServer({ server });

wss.on("connection", ws => {
  clients.set(ws, { playerId: null, roomCode: null });
  send(ws, "connected", { message: "Conectado al servidor de Sonic.exe Survival." });

  ws.on("message", raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); }
    catch { return send(ws, "error", { message: "Mensaje JSON inválido." }); }

    const state = clients.get(ws) || {};
    if (msg.type === "create_room") {
      if (state.roomCode) leaveRoom(ws);
      const code = makeCode();
      const room = { code, isPublic: Boolean(msg.isPublic), ownerId: null, started: false, players: new Map() };
      rooms.set(code, room);
      joinRoom(ws, room, msg.name);
      room.ownerId = clients.get(ws).playerId;
      broadcast(room, "room_updated", { room: roomSnapshot(room) });
      return;
    }

    if (msg.type === "join_room") {
      if (state.roomCode) leaveRoom(ws);
      const code = String(msg.code || "").toUpperCase().trim();
      const room = rooms.get(code);
      if (!room) return send(ws, "error", { message: "No se encontró la sala." });
      return joinRoom(ws, room, msg.name);
    }

    if (msg.type === "list_rooms") {
      const list = [...rooms.values()].filter(r => r.isPublic && !r.started)
        .map(r => ({ code: r.code, players: r.players.size, maxPlayers: MAX_PLAYERS }));
      return send(ws, "rooms_list", { rooms: list });
    }

    if (msg.type === "chat") {
      const room = rooms.get(state.roomCode);
      if (!room) return send(ws, "error", { message: "Primero debes entrar a una sala." });
      const text = String(msg.text || "").trim().slice(0, 300);
      if (text) broadcast(room, "chat", {
        playerId: state.playerId,
        name: room.players.get(state.playerId)?.name || "Jugador",
        text
      });
      return;
    }

    if (msg.type === "start_match") {
      const room = rooms.get(state.roomCode);
      if (!room || room.ownerId !== state.playerId)
        return send(ws, "error", { message: "Solo el dueño puede iniciar la partida." });
      room.started = true;
      return broadcast(room, "match_started", { room: roomSnapshot(room) });
    }

    if (msg.type === "leave_room") return leaveRoom(ws);
    send(ws, "error", { message: "Tipo de mensaje desconocido." });
  });

  ws.on("close", () => leaveRoom(ws));
  ws.on("error", () => leaveRoom(ws));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("Sonic.exe Survival server listening on port " + PORT);
});
