import http from "http";
import dotenv from "dotenv";
import { Server as SocketIOServer } from "socket.io";
import { createApp, createCorsOptions } from "./app.js";
import { registerSocketHandlers } from "./realtime.js";
import { setIO } from "./socket.js";
import { initDatabase, retryDatabaseInBackground } from "./database/init.js";
import { parseAllowedOrigins } from "./utils/allowedOrigins.js";

dotenv.config();

if (!process.env.JWT_SECRET) {
  console.warn("ADVERTENCIA: JWT_SECRET no está definido en .env");
}

const allowedOrigins = parseAllowedOrigins();
console.log(`CORS: ${allowedOrigins.join(", ")}`);

const corsOptions = createCorsOptions(allowedOrigins);
const app = createApp({ corsOptions });
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: corsOptions,
  transports: ["websocket", "polling"],
  pingInterval: 10000,
  pingTimeout: 8000,
});
setIO(io);
registerSocketHandlers(io);

const PORT = process.env.PORT || 3000;

const start = async () => {
  // Socket.IO vive en este HTTP server: hay que escuchar aunque MySQL falle,
  // si no el frontend recibe ERR_CONNECTION_REFUSED en /socket.io/.
  server.listen(PORT, () => {
    console.log(`Servidor en http://localhost:${PORT}`);
  });

  try {
    await initDatabase();
  } catch (error) {
    console.error("Error al iniciar la base de datos:", error.message);
    console.error(
      "HTTP y Socket.IO siguen activos. Revisa la base de datos (servicio encendido, host/puerto/usuario actuales) o usa MySQL local."
    );
    retryDatabaseInBackground();
  }
};

start();
