// Game audio synthesized with the Web Audio API (no audio files to download).
// Sounds aim for a warm, casual-game feel rather than plain beeps: soft
// "pops" and clicks use filtered noise, musical cues layer slightly detuned
// voices through a low-pass filter, and notes glide instead of snapping.
//
// Two independent channels, each with its own mute preference persisted in
// localStorage so they survive reloads:
//   - sfx:   short sound effects (ball drawn, number marked, bingo, winner…)
//   - music: a gentle looping background track

export const SFX_MUTE_KEY = "bingo.sfxMuted";
export const MUSIC_MUTE_KEY = "bingo.musicMuted";

/**
 * A voice is one layer of a sound. `kind: "tone"` (default) is an oscillator;
 * `kind: "noise"` is a short filtered noise burst for pops/clicks.
 * @typedef {{
 *   kind?: "tone" | "noise",
 *   at?: number, start?: number, duration: number, gain?: number, attack?: number,
 *   freq?: number, freqEnd?: number, type?: OscillatorType, detune?: number, lowpass?: number,
 *   q?: number
 * }} Voice
 */

/** @type {Record<string, Voice[]>} */
export const SOUNDS = {
  // Soft "pop" when a new ball is drawn — a quick click plus a dropping boop.
  ball: [
    { kind: "noise", at: 0, duration: 0.03, gain: 0.07, freq: 1900, q: 1.2 },
    { freq: 760, freqEnd: 420, at: 0, duration: 0.16, type: "sine", gain: 0.22, lowpass: 1900 },
    { freq: 1140, freqEnd: 760, at: 0, duration: 0.1, type: "triangle", gain: 0.06, lowpass: 2400 },
  ],
  // Light wooden "tick" when the player marks a number.
  mark: [
    { kind: "noise", at: 0, duration: 0.02, gain: 0.05, freq: 2600, q: 0.9 },
    { freq: 560, freqEnd: 420, at: 0, duration: 0.05, type: "triangle", gain: 0.07 },
  ],
  // Warm rising cue when entering the site / joining a table.
  enter: [
    { freq: 523.25, at: 0, duration: 0.14, type: "triangle", gain: 0.15, detune: 6, lowpass: 2400 },
    {
      freq: 783.99,
      at: 0.1,
      duration: 0.28,
      type: "triangle",
      gain: 0.17,
      detune: 6,
      lowpass: 2600,
    },
  ],
  // Someone else shouted bingo — a friendly ding-dong.
  bingo: [
    { freq: 659.25, at: 0, duration: 0.16, type: "triangle", gain: 0.15, detune: 5, lowpass: 2500 },
    {
      freq: 880.0,
      at: 0.14,
      duration: 0.3,
      type: "triangle",
      gain: 0.15,
      detune: 5,
      lowpass: 2700,
    },
  ],
  // You won (bingo or raffle) — a cheerful, warm arpeggio.
  winner: [
    { freq: 523.25, at: 0, duration: 0.16, type: "triangle", gain: 0.2, detune: 6, lowpass: 2600 },
    {
      freq: 659.25,
      at: 0.11,
      duration: 0.16,
      type: "triangle",
      gain: 0.2,
      detune: 6,
      lowpass: 2700,
    },
    {
      freq: 783.99,
      at: 0.22,
      duration: 0.18,
      type: "triangle",
      gain: 0.2,
      detune: 6,
      lowpass: 2800,
    },
    {
      freq: 1046.5,
      at: 0.34,
      duration: 0.5,
      type: "triangle",
      gain: 0.22,
      detune: 7,
      lowpass: 3000,
    },
  ],
  // The round/game ended for everyone — a gentle resolving cadence.
  gameOver: [
    { freq: 659.25, at: 0, duration: 0.18, type: "triangle", gain: 0.15, detune: 5, lowpass: 2400 },
    {
      freq: 523.25,
      at: 0.16,
      duration: 0.2,
      type: "triangle",
      gain: 0.15,
      detune: 5,
      lowpass: 2300,
    },
    {
      freq: 392.0,
      at: 0.32,
      duration: 0.5,
      type: "triangle",
      gain: 0.16,
      detune: 5,
      lowpass: 2100,
    },
  ],
};

/**
 * @param {string} key
 * @param {Storage | undefined} storage
 */
function readFlag(key, storage) {
  try {
    return storage?.getItem(key) === "1";
  } catch {
    return false;
  }
}

/**
 * @param {string} key
 * @param {boolean} value
 * @param {Storage | undefined} storage
 */
function writeFlag(key, value, storage) {
  try {
    storage?.setItem(key, value ? "1" : "0");
  } catch {
    // Private mode or storage disabled: the preference just won't persist.
  }
}

/** @param {Storage | undefined} storage */
export const readSfxMuted = (storage = globalThis.localStorage) => readFlag(SFX_MUTE_KEY, storage);
/** @param {boolean} muted @param {Storage | undefined} storage */
export const writeSfxMuted = (muted, storage = globalThis.localStorage) =>
  writeFlag(SFX_MUTE_KEY, muted, storage);
/** @param {Storage | undefined} storage */
export const readMusicMuted = (storage = globalThis.localStorage) =>
  readFlag(MUSIC_MUTE_KEY, storage);
/** @param {boolean} muted @param {Storage | undefined} storage */
export const writeMusicMuted = (muted, storage = globalThis.localStorage) =>
  writeFlag(MUSIC_MUTE_KEY, muted, storage);

/** @type {AudioContext | null} */
let context = null;

function getContext() {
  if (context) return context;
  const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioCtx) return null;
  context = new AudioCtx();
  return context;
}

/** Browsers start audio suspended until a user gesture; call this from one. */
export function unlockAudio() {
  const ctx = getContext();
  if (ctx?.state === "suspended") void ctx.resume();
}

// --- Low-level voice scheduling ----------------------------------------------

/** @type {AudioBuffer | null} */
let noiseBuffer = null;

function getNoiseBuffer(ctx) {
  if (noiseBuffer) return noiseBuffer;
  if (typeof ctx.createBuffer !== "function") return null;
  const rate = ctx.sampleRate || 44100;
  const buf = ctx.createBuffer(1, Math.floor(rate * 0.3), rate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buf;
  return buf;
}

function voiceStart(ctx, v) {
  return v.start != null ? v.start : ctx.currentTime + (v.at || 0);
}

/**
 * @param {AudioContext} ctx
 * @param {Voice} v
 * @param {AudioNode} dest
 */
function scheduleTone(ctx, v, dest) {
  const start = voiceStart(ctx, v);
  const end = start + v.duration;
  const peak = v.gain ?? 0.15;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + (v.attack ?? 0.012));
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  if (v.lowpass && typeof ctx.createBiquadFilter === "function") {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(v.lowpass, start);
    gain.connect(lp).connect(dest);
  } else {
    gain.connect(dest);
  }

  const addOsc = (detune) => {
    const osc = ctx.createOscillator();
    osc.type = v.type || "sine";
    osc.frequency.setValueAtTime(v.freq ?? 440, start);
    if (v.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, v.freqEnd), end);
    if (detune && typeof osc.detune?.setValueAtTime === "function")
      osc.detune.setValueAtTime(detune, start);
    osc.connect(gain);
    osc.start(start);
    osc.stop(end + 0.03);
  };

  addOsc(0);
  if (v.detune) {
    addOsc(v.detune);
    addOsc(-v.detune);
  }
}

/**
 * @param {AudioContext} ctx
 * @param {Voice} v
 * @param {AudioNode} dest
 */
function scheduleNoise(ctx, v, dest) {
  if (typeof ctx.createBufferSource !== "function") return;
  const buffer = getNoiseBuffer(ctx);
  if (!buffer) return;
  const start = voiceStart(ctx, v);
  const end = start + v.duration;

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(v.gain ?? 0.06, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  if (typeof ctx.createBiquadFilter === "function") {
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(v.freq ?? 2000, start);
    bp.Q.setValueAtTime(v.q ?? 1, start);
    src.connect(bp).connect(gain).connect(dest);
  } else {
    src.connect(gain).connect(dest);
  }
  src.start(start);
  src.stop(end + 0.02);
}

/** Schedules a set of voices to a destination. Never throws. */
function emit(voices, ctx = getContext(), dest) {
  try {
    if (!ctx || ctx.state === "closed") return false;
    if (ctx.state === "suspended") void ctx.resume();
    const out = dest || ctx.destination;
    voices.forEach((v) =>
      v.kind === "noise" ? scheduleNoise(ctx, v, out) : scheduleTone(ctx, v, out)
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Plays one of the named sound effects unless muted. Never throws.
 * @param {keyof typeof SOUNDS} name
 * @param {{ muted?: boolean, ctx?: AudioContext | null }} [options]
 * @returns {boolean} whether the sound was scheduled
 */
export function playSound(name, options = {}) {
  const muted = options.muted ?? readSfxMuted();
  const voices = SOUNDS[name];
  if (muted || !voices) return false;
  return emit(voices, options.ctx ?? getContext());
}

/**
 * Plays a countdown tick whose pitch and punch rise as the clock nears zero.
 * Use it once per second over the final seconds of the round.
 * @param {number} secondsLeft
 * @param {{ muted?: boolean, ctx?: AudioContext | null }} [options]
 * @returns {boolean}
 */
export function playCountdownTick(secondsLeft, options = {}) {
  const muted = options.muted ?? readSfxMuted();
  if (muted) return false;
  const n = Math.max(1, Math.min(10, secondsLeft));
  const freq = 420 + (10 - n) * 55; // ~420 Hz at 10s → ~915 Hz at 1s
  const strong = secondsLeft <= 3;
  return emit(
    [
      { kind: "noise", at: 0, duration: 0.03, gain: strong ? 0.1 : 0.06, freq: 2600, q: 1 },
      {
        freq,
        freqEnd: freq * 0.82,
        at: 0,
        duration: strong ? 0.12 : 0.07,
        type: "triangle",
        gain: strong ? 0.15 : 0.1,
        lowpass: 3000,
      },
    ],
    options.ctx ?? getContext()
  );
}

// --- Background music --------------------------------------------------------

// A warm, simple "music box" loop over a I–vi–IV–V progression (C–Am–F–G):
// a soft bass per bar and a gentle melody with rests so it never feels
// mechanical. 0 = rest. Frequencies in Hz.
const MUSIC_BARS = [
  { bass: 130.81, mel: [392.0, 0, 523.25, 392.0, 659.25, 0, 523.25, 440.0] }, // C
  { bass: 110.0, mel: [329.63, 0, 440.0, 329.63, 523.25, 0, 440.0, 392.0] }, // Am
  { bass: 174.61, mel: [349.23, 0, 440.0, 349.23, 523.25, 0, 440.0, 349.23] }, // F
  { bass: 196.0, mel: [392.0, 0, 493.88, 392.0, 587.33, 0, 493.88, 440.0] }, // G
];
const MUSIC_EIGHTH = 0.32; // seconds per eighth note (~94 BPM)
const MUSIC_STEPS_PER_BAR = 8;
const MUSIC_GAIN = 0.05;

// Tense variant for the final seconds (only used if music ever plays then).
const MUSIC_INTENSE_BASS = 110.0;
const MUSIC_INTENSE_NOTES = [440.0, 523.25, 587.33, 659.25];
const MUSIC_INTENSE_EIGHTH = 0.16;

/** @type {{ timer: ReturnType<typeof setInterval> | null, master: GainNode | null, nextTime: number, step: number, intense: boolean }} */
const music = { timer: null, master: null, nextTime: 0, step: 0, intense: false };

function scheduleMusicNote(ctx, master) {
  const t = music.nextTime;
  if (music.intense) {
    scheduleTone(
      ctx,
      {
        start: t,
        duration: MUSIC_INTENSE_EIGHTH * 0.7,
        freq: MUSIC_INTENSE_BASS,
        type: "sine",
        gain: 0.6,
      },
      master
    );
    scheduleTone(
      ctx,
      {
        start: t,
        duration: MUSIC_INTENSE_EIGHTH * 0.75,
        freq: MUSIC_INTENSE_NOTES[music.step % MUSIC_INTENSE_NOTES.length],
        type: "triangle",
        gain: 0.4,
        lowpass: 2200,
      },
      master
    );
    music.step = (music.step + 1) % MUSIC_INTENSE_NOTES.length;
    music.nextTime += MUSIC_INTENSE_EIGHTH;
    return;
  }

  const bar = MUSIC_BARS[Math.floor(music.step / MUSIC_STEPS_PER_BAR) % MUSIC_BARS.length];
  const eighth = music.step % MUSIC_STEPS_PER_BAR;

  if (eighth === 0) {
    scheduleTone(
      ctx,
      {
        start: t,
        duration: MUSIC_EIGHTH * MUSIC_STEPS_PER_BAR * 0.95,
        freq: bar.bass,
        type: "sine",
        gain: 0.5,
        attack: 0.03,
        lowpass: 900,
      },
      master
    );
  }

  const note = bar.mel[eighth];
  if (note) {
    // A touch of human jitter in timing and loudness.
    const swing = (eighth % 2 === 1 ? MUSIC_EIGHTH * 0.1 : 0) + Math.random() * 0.01;
    scheduleTone(
      ctx,
      {
        start: t + swing,
        duration: MUSIC_EIGHTH * 1.5,
        freq: note,
        type: "triangle",
        gain: 0.4 + Math.random() * 0.1,
        attack: 0.01,
        lowpass: 1600,
      },
      master
    );
  }

  music.step = (music.step + 1) % (MUSIC_BARS.length * MUSIC_STEPS_PER_BAR);
  music.nextTime += MUSIC_EIGHTH;
}

/**
 * Switches the running background music between the calm loop and the tense
 * variant. No-op when music is not playing. Never throws.
 * @param {boolean} on
 */
export function setMusicIntense(on) {
  const next = !!on;
  if (music.intense === next) return;
  music.intense = next;
  if (music.timer) music.step = 0;
}

/** @returns {boolean} */
export function isMusicPlaying() {
  return music.timer != null;
}

/**
 * Starts (or keeps) the looping background music. No-op when muted, already
 * playing, or audio is unavailable. Never throws.
 * @param {{ muted?: boolean, ctx?: AudioContext | null }} [options]
 * @returns {boolean} whether music is now playing
 */
export function startMusic(options = {}) {
  const muted = options.muted ?? readMusicMuted();
  if (muted || music.timer) return !muted && !!music.timer;
  try {
    const ctx = options.ctx ?? getContext();
    if (!ctx || ctx.state === "closed") return false;
    if (ctx.state === "suspended") void ctx.resume();

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(MUSIC_GAIN, ctx.currentTime + 1.4);
    master.connect(ctx.destination);
    music.master = master;
    music.step = 0;
    music.intense = false;
    music.nextTime = ctx.currentTime + 0.1;

    const pump = () => {
      try {
        while (music.nextTime < ctx.currentTime + 0.6) scheduleMusicNote(ctx, master);
      } catch {
        stopMusic();
      }
    };
    pump();
    music.timer = setInterval(pump, 200);
    return true;
  } catch {
    stopMusic();
    return false;
  }
}

/** Stops the background music and releases its nodes. Never throws. */
export function stopMusic() {
  if (music.timer) {
    clearInterval(music.timer);
    music.timer = null;
  }
  music.intense = false;
  const master = music.master;
  music.master = null;
  if (!master) return;
  try {
    const now = context?.currentTime ?? 0;
    master.gain.cancelScheduledValues?.(now);
    master.gain.setValueAtTime?.(master.gain.value ?? MUSIC_GAIN, now);
    master.gain.exponentialRampToValueAtTime?.(0.0001, now + 0.3);
    setTimeout(() => {
      try {
        master.disconnect();
      } catch {
        // already disconnected
      }
    }, 400);
  } catch {
    try {
      master.disconnect();
    } catch {
      // ignore
    }
  }
}
