// Short game sounds synthesized with the Web Audio API (no audio files to download).
// The mute preference is persisted in localStorage so it survives reloads.

export const MUTE_STORAGE_KEY = "bingo.soundMuted";

/** @typedef {{ freq: number, at: number, duration: number, type?: OscillatorType, gain?: number }} Tone */

/** @type {Record<string, Tone[]>} */
export const SOUNDS = {
  // Soft "pop" when a new ball is drawn.
  ball: [
    { freq: 660, at: 0, duration: 0.09, type: "triangle", gain: 0.18 },
    { freq: 990, at: 0.07, duration: 0.12, type: "triangle", gain: 0.14 },
  ],
  // Someone else shouted bingo.
  bingo: [
    { freq: 523, at: 0, duration: 0.14, type: "square", gain: 0.08 },
    { freq: 659, at: 0.12, duration: 0.14, type: "square", gain: 0.08 },
    { freq: 784, at: 0.24, duration: 0.22, type: "square", gain: 0.08 },
  ],
  // You won (bingo or raffle).
  winner: [
    { freq: 523, at: 0, duration: 0.12, type: "triangle", gain: 0.2 },
    { freq: 659, at: 0.11, duration: 0.12, type: "triangle", gain: 0.2 },
    { freq: 784, at: 0.22, duration: 0.12, type: "triangle", gain: 0.2 },
    { freq: 1047, at: 0.33, duration: 0.45, type: "triangle", gain: 0.22 },
  ],
};

/** @param {Storage | undefined} storage */
export function readMuted(storage = globalThis.localStorage) {
  try {
    return storage?.getItem(MUTE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * @param {boolean} muted
 * @param {Storage | undefined} storage
 */
export function writeMuted(muted, storage = globalThis.localStorage) {
  try {
    storage?.setItem(MUTE_STORAGE_KEY, muted ? "1" : "0");
  } catch {
    // Private mode or storage disabled: the preference just won't persist.
  }
}

/** @type {AudioContext | null} */
let context = null;

function getContext() {
  if (context) return context;
  const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioCtx) return null;
  context = new AudioCtx();
  return context;
}

/**
 * Browsers start audio suspended until a user gesture; call this from one.
 */
export function unlockAudio() {
  const ctx = getContext();
  if (ctx?.state === "suspended") void ctx.resume();
}

/**
 * @param {AudioContext} ctx
 * @param {Tone} tone
 */
function scheduleTone(ctx, tone) {
  const start = ctx.currentTime + tone.at;
  const end = start + tone.duration;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = tone.type || "sine";
  osc.frequency.setValueAtTime(tone.freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(tone.gain ?? 0.15, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(end + 0.02);
}

/**
 * Plays one of the named sounds unless muted. Never throws.
 * @param {keyof typeof SOUNDS} name
 * @param {{ muted?: boolean, ctx?: AudioContext | null }} [options]
 * @returns {boolean} whether the sound was scheduled
 */
export function playSound(name, options = {}) {
  const muted = options.muted ?? readMuted();
  const tones = SOUNDS[name];
  if (muted || !tones) return false;
  try {
    const ctx = options.ctx ?? getContext();
    if (!ctx || ctx.state === "closed") return false;
    if (ctx.state === "suspended") void ctx.resume();
    tones.forEach((tone) => scheduleTone(ctx, tone));
    return true;
  } catch {
    return false;
  }
}
