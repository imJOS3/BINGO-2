import express from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import "./model/Users.js";
import "./model/GameMode.js";
import "./model/games.js";
import "./model/bingoCards.js";
import "./model/UserGames.js";
import "./model/calledNumber.js";
import bingoRoutes from "./routes/bingoRoutes.js";
import openapiSpec from "./docs/openapi.js";
import { isOriginAllowed } from "./utils/allowedOrigins.js";
import { isDatabaseReady } from "./database/status.js";
import { applySecurity, DEFAULT_RATE_LIMITS } from "./middleware/security.js";

/** CORS options shared by Express and Socket.IO. */
export const createCorsOptions = (allowedOrigins) => ({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    callback(null, isOriginAllowed(origin, allowedOrigins));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
});

/** Builds the Express app (no listening, no DB init) so it can be tested in isolation. */
export const createApp = ({ corsOptions, rateLimits = DEFAULT_RATE_LIMITS }) => {
  const app = express();

  applySecurity(app, rateLimits);
  app.use(cors(corsOptions));
  app.use(express.json({ limit: "50kb" }));

  // Lightweight liveness probe for uptime pings and the frontend wake-up screen.
  // Never touches MySQL so it answers even while the database is still connecting.
  app.get("/api/health", (_req, res) => {
    res.set("Cache-Control", "no-store");
    res.json({
      status: "ok",
      uptime: Math.round(process.uptime()),
      database: isDatabaseReady() ? "connected" : "connecting",
    });
  });

  app.get("/api/openapi.json", (_req, res) => {
    res.json(openapiSpec);
  });
  app.use(
    "/api/docs",
    swaggerUi.serve,
    swaggerUi.setup(openapiSpec, {
      customSiteTitle: "Bingonline API",
      swaggerOptions: { persistAuthorization: true },
    })
  );

  app.use("/api", bingoRoutes);

  app.get("/", (_req, res) => {
    res.send("¡Servidor funcionando! Documentación: /api/docs");
  });

  return app;
};
