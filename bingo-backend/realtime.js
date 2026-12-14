import { joinPresence, leavePresence, setAway } from "./services/presence.js";

/** Socket.IO handlers for table chat and presence. */
export const registerSocketHandlers = (io) => {
  const chatHistoryByGame = new Map();

  const rememberChat = (gameId, msg) => {
    if (!gameId) return;
    const key = String(gameId);
    const list = chatHistoryByGame.get(key) || [];
    list.push(msg);
    chatHistoryByGame.set(key, list.slice(-100));
  };

  io.on("connection", (socket) => {
    console.log(`Usuario conectado: ${socket.id}`);

    socket.on("joinGameChat", (gameId) => {
      if (!gameId) return;
      const room = `game:${gameId}`;
      socket.join(room);
      socket.emit("chatHistory", chatHistoryByGame.get(String(gameId)) || []);
    });

    socket.on("presenceJoin", (payload) => {
      joinPresence(socket, payload || {});
    });

    socket.on("presenceAway", () => setAway(socket, true));
    socket.on("presenceBack", () => setAway(socket, false));

    socket.on("chatMessage", (payload) => {
      const data = typeof payload === "string" ? { message: payload } : payload || {};
      const text = typeof data.message === "string" ? data.message.trim() : "";
      if (!text) return;

      const enriched = {
        id: `${socket.id}-${Date.now()}`,
        socketId: socket.id,
        message: text.slice(0, 500),
        nickname: (data.nickname && String(data.nickname).slice(0, 20)) || "Jugador",
        userId: data.userId ?? null,
        isHost: Boolean(data.isHost),
        gameId: data.gameId ?? null,
        createdAt: data.createdAt || new Date().toISOString(),
      };

      rememberChat(enriched.gameId, enriched);

      const room = data.gameId ? `game:${data.gameId}` : null;
      if (room) {
        io.to(room).emit("chatMessage", enriched);
      } else {
        io.emit("chatMessage", enriched);
      }
    });

    socket.on("disconnect", () => {
      leavePresence(socket);
    });
  });
};
