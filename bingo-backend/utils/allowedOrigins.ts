export const DEFAULT_DEV_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"];

const clean = (origin: unknown): string =>
  String(origin || "")
    .trim()
    .replace(/\/+$/, "");

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Turns a single allow-list entry into a matcher. Entries without a `*` match
 * exactly; an entry with `*` becomes a wildcard where each `*` matches any run
 * of characters that contains no dot, so it never crosses a subdomain boundary.
 * This lets one entry such as `https://bingo-2-*-jos3s-projects.vercel.app`
 * cover every Vercel preview deployment of that project automatically.
 */
const toMatcher = (entry: string): ((origin: string) => boolean) => {
  const cleaned = clean(entry);
  if (!cleaned.includes("*")) return (origin) => origin === cleaned;
  const pattern = new RegExp(`^${escapeRegExp(cleaned).replace(/\\\*/g, "[^.]*")}$`);
  return (origin) => pattern.test(origin);
};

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

export const isOriginAllowed = (origin: unknown, allowList: string[]): boolean => {
  const target = clean(origin);
  if (!target) return false;
  return allowList.some((entry) => toMatcher(entry)(target));
};
