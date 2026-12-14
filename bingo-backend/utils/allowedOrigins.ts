export const DEFAULT_DEV_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"];

const clean = (origin: unknown): string =>
  String(origin || "")
    .trim()
    .replace(/\/+$/, "");

/**
 * Builds the CORS allow-list from the environment.
 * ALLOWED_ORIGINS is a comma-separated list; FRONTEND_URL is kept as a legacy extra origin.
 * Falls back to the local Vite dev origins when nothing is configured.
 */
export const parseAllowedOrigins = (env: NodeJS.ProcessEnv = process.env): string[] => {
  const configured = String(env.ALLOWED_ORIGINS || "")
    .split(",")
    .map(clean)
    .filter(Boolean);

  const origins = configured.length ? configured : [...DEFAULT_DEV_ORIGINS];
  const legacy = clean(env.FRONTEND_URL);
  if (legacy) origins.push(legacy);

  return [...new Set(origins)];
};

export const isOriginAllowed = (origin: unknown, allowList: string[]): boolean =>
  allowList.includes(clean(origin));
