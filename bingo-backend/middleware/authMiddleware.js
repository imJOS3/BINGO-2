import jwt from "jsonwebtoken";

const bearerToken = (req) => {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  return scheme === "Bearer" && token ? token : null;
};

/**
 * @typedef {{ id: number, nickname: string, isGuest?: boolean, provider?: string }} TokenPayload
 */

/**
 * Decodes a JWT; returns its payload or null if missing/invalid/expired.
 * @param {string | null | undefined} token
 * @returns {TokenPayload | null}
 */
export const decodeToken = (token) => {
  if (!token || !process.env.JWT_SECRET) return null;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    return typeof payload === "object" ? /** @type {TokenPayload} */ (payload) : null;
  } catch {
    return null;
  }
};

const attachUser = (req, payload) => {
  req.userId = Number(payload.id);
  req.nickname = payload.nickname;
};

/**
 * Requires a valid JWT. The acting user always comes from the token, never
 * from `user_id` / `creator_id` in the request.
 */
export const requireAuth = (req, res, next) => {
  const payload = decodeToken(bearerToken(req));
  if (!payload?.id) {
    return res.status(401).json({ code: "UNAUTHORIZED", message: "Inicia sesión para continuar" });
  }
  attachUser(req, payload);
  next();
};

/** Same as requireAuth, but `:param` in the URL must be the caller's own id. */
export const requireSelf =
  (param = "user_id") =>
  (req, res, next) =>
    requireAuth(req, res, () => {
      if (Number(req.params[param]) !== req.userId) {
        return res.status(403).json({ code: "FORBIDDEN", message: "No tienes permiso para eso" });
      }
      next();
    });

/** Uses the JWT when present (e.g. to show the host their join_key); never required. */
export const optionalAuth = (req, _res, next) => {
  const payload = decodeToken(bearerToken(req));
  if (payload?.id) attachUser(req, payload);
  next();
};
