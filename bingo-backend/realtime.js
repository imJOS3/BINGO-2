import games from "./model/games.js";
import { decodeToken } from "./middleware/authMiddleware.js";
import { joinPresence, leavePresence, setAway } from "./services/presence.js";

const CHAT_HISTORY = 100;
const CHAT_MAX_LENGTH = 500;

/**
 * Identifies the player from the JWT sent in the handshake (`auth.token`).
 * Anonymous sockets may still connect and receive public broadcasts, but they
 * cannot announce presence or chat. Identity is never taken from event payloads.
 */
export const socketAuth = (socket, next) => {
  const payload = decodeToken(socket.handshake.auth?.token);
  socket.data.user = payload?.id ? { id: Number(payload.id), nickname: payload.nickname } : null;
  next();
};

const isHostOf = async (gameId, userId) => {
  if (!gameId) return false;
  try {
    const game = await games.findByPk(gameId, { attributes: ["id", "creator_id"] });
    return Number(game?.creator_id) === userId;
  } catch {
    return false;
  }
};

/** Socket.IO handlers for table chat and presence. */
export const registerSocketHandlers = (io) => {
  const chatHistoryByGame = new Map();

  const rememberChat = (gameId, msg) => {
    if (!gameId) return;
    const key = String(gameId);
    const list = chatHistoryByGame.get(key) || [];
    list.push(msg);
    chatHistoryByGame.set(key, list.slice(-CHAT_HISTORY));
  };

  io.use(socketAuth);

  io.on("connection", (socket) => {
    console.log(`Usuario conectado: ${socket.id}`);

    socket.on("joinGameChat", (gameId) => {
      if (!gameId) return;
      const room = `game:${gameId}`;
      socket.join(room);
      socket.emit("chatHistory", chatHistoryByGame.get(String(gameId)) || []);
    });

    socket.on("presenceJoin", (payload) => {
      const user = socket.data.user;
      if (!user) return;
      joinPresence(socket, {
        gameId: payload?.gameId,
        userId: user.id,
        nickname: user.nickname,
      });
    });

    socket.on("presenceAway", () => setAway(socket, true));
    socket.on("presenceBack", () => setAway(socket, false));

    socket.on("chatMessage", async (payload) => {
      const user = socket.data.user;
      if (!user) return;

      const data = typeof payload === "string" ? { message: payload } : payload || {};
      const text = typeof data.message === "string" ? data.message.trim() : "";
      if (!text) return;

      const gameId = data.gameId ?? null;
      const enriched = {
        id: `${socket.id}-${Date.now()}`,
        socketId: socket.id,
        message: text.slice(0, CHAT_MAX_LENGTH),
        nickname: String(user.nickname || "Jugador").slice(0, 20),
        userId: user.id,
        isHost: await isHostOf(gameId, user.id),
        gameId,
        createdAt: new Date().toISOString(),
      };

      rememberChat(gameId, enriched);

      if (gameId) {
        io.to(`game:${gameId}`).emit("chatMessage", enriched);
      } else {
        io.emit("chatMessage", enriched);
      }
    });

    socket.on("disconnect", () => {
      leavePresence(socket);
    });
  });
};
