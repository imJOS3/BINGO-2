import { useEffect, useState } from "preact/hooks";

const API_URL = String(import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

// Below this delay the gate renders nothing, so a warm server never flashes the screen.
const GRACE_MS = 1200;
// Render's free plan holds the first request while the instance boots (~30–60 s).
const ATTEMPT_TIMEOUT_MS = 15000;
const RETRY_DELAYS_MS = [1500, 2500, 4000, 6000];
const SLOW_AFTER_MS = 90000;

// Pages that work without the API.
const STATIC_PATHS = ["/terms", "/privacy"];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function pingHealth(signal) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS);
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort);
  try {
    const res = await fetch(`${API_URL}/api/health`, {
      cache: "no-store",
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", abort);
  }
}

const isStaticPage = () =>
  typeof window !== "undefined" && STATIC_PATHS.includes(window.location.pathname);

/**
 * Waits for the backend before mounting the app. On a cold start (Render free plan)
 * it shows a friendly "waking up" screen and retries automatically instead of errors.
 */
export default function ServerWakeGate({ children }) {
  const skip = !API_URL || isStaticPage();
  const [ready, setReady] = useState(skip);
  const [showScreen, setShowScreen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [slow, setSlow] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (skip) return undefined;

    const lifecycle = new AbortController();
    const startedAt = Date.now();
    const graceTimer = setTimeout(() => setShowScreen(true), GRACE_MS);

    (async () => {
      for (let i = 0; !lifecycle.signal.aborted; i++) {
        setAttempt(i + 1);
        if (await pingHealth(lifecycle.signal)) {
          if (!lifecycle.signal.aborted) setReady(true);
          return;
        }
        if (Date.now() - startedAt > SLOW_AFTER_MS) setSlow(true);
        await sleep(RETRY_DELAYS_MS[Math.min(i, RETRY_DELAYS_MS.length - 1)]);
      }
    })();

    return () => {
      clearTimeout(graceTimer);
      lifecycle.abort();
    };
  }, [skip, retryKey]);

  if (ready) return children;
  if (!showScreen) return <div className="h-full bg-[var(--bingo-felt-deep)]" />;

  return (
    <div
      className="bingo-felt flex h-full flex-col items-center justify-center px-6 text-center text-white"
      role="status"
      aria-live="polite"
    >
      <div className="relative mb-6 h-20 w-20">
        <div className="absolute inset-0 animate-ping rounded-full bg-[var(--bingo-amber)]/25" />
        <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-[var(--bingo-amber)] font-bingo text-3xl text-[var(--bingo-ink)] shadow-[4px_4px_0_rgba(6,40,32,0.45)]">
          B
        </div>
      </div>
      <h1 className="font-bingo text-3xl sm:text-4xl">Despertando el servidor…</h1>
      <p className="mt-3 max-w-sm text-sm font-semibold text-white/80 sm:text-base">
        El servidor gratuito se duerme cuando nadie juega. Puede tardar hasta un
        minuto en arrancar; seguimos intentándolo solos.
      </p>
      <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-white/55">
        Intento {attempt}
      </p>
      {slow && (
        <div className="mt-6 flex flex-col items-center gap-3">
          <p className="max-w-sm text-sm text-white/75">
            Está tardando más de lo normal. Revisa tu conexión o vuelve a intentarlo.
          </p>
          <button
            type="button"
            onClick={() => {
              setSlow(false);
              setRetryKey((k) => k + 1);
            }}
            className="rounded-xl bg-[var(--bingo-amber)] px-5 py-2 font-bold text-[var(--bingo-ink)] shadow-[3px_3px_0_rgba(6,40,32,0.45)]"
          >
            Reintentar ahora
          </button>
        </div>
      )}
    </div>
  );
}
