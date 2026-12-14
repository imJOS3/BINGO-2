import helmet from "helmet";
import { rateLimit } from "express-rate-limit";

const limitResponse = {
  code: "RATE_LIMITED",
  message: "Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.",
};

const limiter = (windowMs, limit) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: limitResponse,
  });

export const DEFAULT_RATE_LIMITS = {
  // Every /api request per IP.
  api: { windowMs: 5 * 60 * 1000, limit: 600 },
  // Login, register, guest and Google sign-in per IP.
  auth: { windowMs: 15 * 60 * 1000, limit: 30 },
  // Table creation per IP.
  createGame: { windowMs: 10 * 60 * 1000, limit: 15 },
};

/** helmet + rate limiters. Limiters are created per app so tests stay isolated. */
export const applySecurity = (app, limits = DEFAULT_RATE_LIMITS) => {
  // Render terminates TLS in front of the app: trust one proxy hop for req.ip.
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(helmet());

  const api = limiter(limits.api.windowMs, limits.api.limit);
  const auth = limiter(limits.auth.windowMs, limits.auth.limit);
  const createGame = limiter(limits.createGame.windowMs, limits.createGame.limit);

  app.use("/api", (req, res, next) => (req.path === "/health" ? next() : api(req, res, next)));
  app.use(["/api/login", "/api/register", "/api/auth/guest", "/api/auth/google"], auth);
  app.post("/api/game", createGame);
};
