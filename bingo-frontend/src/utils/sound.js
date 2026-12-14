// Game audio synthesized with the Web Audio API (no audio files to download).
// Two independent channels, each with its own mute preference persisted in
// localStorage so they survive reloads:
//   - sfx:   short sound effects (ball drawn, number marked, bingo, winner)
//   - music: a gentle looping background track

export const SFX_MUTE_KEY = "bingo.sfxMuted";
export const MUSIC_MUTE_KEY = "bingo.musicMuted";

/** @typedef {{ freq: number, at: number, duration: number, type?: OscillatorType, gain?: number }} Tone */

/** @type {Record<string, Tone[]>} */
export const SOUNDS = {
  // Bright bell "ding" when a new ball is drawn — like a bingo cage chime.
  ball: [
    { freq: 1046.5, at: 0, duration: 0.22, type: "sine", gain: 0.22 }, // C6 body
    { freq: 1568.0, at: 0.015, duration: 0.16, type: "sine", gain: 0.1 }, // G6 shimmer
    { freq: 2093.0, at: 0.015, duration: 0.1, type: "sine", gain: 0.05 }, // C7 sparkle
  ],
  // Light "tick" when the player marks a number on their card.
  mark: [{ freq: 740, at: 0, duration: 0.07, type: "sine", gain: 0.13 }],
  // Confident rising cue when entering the site / joining a table.
  enter: [
    { freq: 523.25, at: 0, duration: 0.12, type: "triangle", gain: 0.18 }, // C5
    { freq: 659.25, at: 0.09, duration: 0.12, type: "triangle", gain: 0.18 }, // E5
    { freq: 783.99, at: 0.18, duration: 0.24, type: "triangle", gain: 0.2 }, // G5
  ],
  // Someone else shouted bingo — a quick, friendly alert.
  bingo: [
    { freq: 659.25, at: 0, duration: 0.12, type: "triangle", gain: 0.16 }, // E5
    { freq: 880.0, at: 0.11, duration: 0.2, type: "triangle", gain: 0.16 }, // A5
  ],
  // You won (bingo or raffle) — a cheerful ascending fanfare.
  winner: [
    { freq: 523.25, at: 0, duration: 0.13, type: "triangle", gain: 0.22 }, // C5
    { freq: 659.25, at: 0.12, duration: 0.13, type: "triangle", gain: 0.22 }, // E5
    { freq: 783.99, at: 0.24, duration: 0.13, type: "triangle", gain: 0.22 }, // G5
    { freq: 1046.5, at: 0.36, duration: 0.45, type: "triangle", gain: 0.24 }, // C6 hold
    { freq: 1318.5, at: 0.42, duration: 0.5, type: "sine", gain: 0.12 }, // E6 shimmer
  ],
  // The round/game ended (for everyone) — a gentle resolving cadence.
  gameOver: [
    { freq: 783.99, at: 0, duration: 0.16, type: "triangle", gain: 0.16 }, // G5
    { freq: 659.25, at: 0.16, duration: 0.16, type: "triangle", gain: 0.16 }, // E5
    { freq: 523.25, at: 0.32, duration: 0.42, type: "triangle", gain: 0.18 }, // C5 resolve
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
 * @param {AudioNode} [destination]
 */
function scheduleTone(ctx, tone, destination) {
  const start = ctx.currentTime + tone.at;
  const end = start + tone.duration;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = tone.type || "sine";
  osc.frequency.setValueAtTime(tone.freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(tone.gain ?? 0.15, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(gain).connect(destination ?? ctx.destination);
  osc.start(start);
  osc.stop(end + 0.02);
}

/** Schedules an arbitrary set of tones. Never throws. */
function emit(tones, ctx = getContext()) {
  try {
    if (!ctx || ctx.state === "closed") return false;
    if (ctx.state === "suspended") void ctx.resume();
    tones.forEach((tone) => scheduleTone(ctx, tone));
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
  const tones = SOUNDS[name];
  if (muted || !tones) return false;
  return emit(tones, options.ctx ?? getContext());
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
  const freq = 440 + (10 - n) * 60; // ~440 Hz at 10s → ~1000 Hz at 1s
  const strong = secondsLeft <= 3;
  return emit(
    [
      {
        freq,
        at: 0,
        duration: strong ? 0.15 : 0.08,
        type: strong ? "square" : "triangle",
        gain: strong ? 0.17 : 0.11,
      },
    ],
    options.ctx ?? getContext()
  );
}

// --- Background music ---------------------------------------------------------

// An upbeat, bingo-hall-style loop: a classic I–vi–IV–V progression (C–Am–F–G)
// with a soft bass note per bar and a bouncy arpeggio over it. Frequencies in Hz.
const MUSIC_BARS = [
  { bass: 130.81, notes: [261.63, 329.63, 392.0, 523.25] }, // C:  C3 | C4 E4 G4 C5
  { bass: 110.0, notes: [220.0, 261.63, 329.63, 440.0] }, // Am: A2 | A3 C4 E4 A4
  { bass: 174.61, notes: [261.63, 349.23, 440.0, 523.25] }, // F:  F3 | C4 F4 A4 C5
  { bass: 196.0, notes: [246.94, 293.66, 392.0, 493.88] }, // G:  G3 | B3 D4 G4 B4
];
// Which chord note each eighth plays — a gentle up-and-down bounce.
const MUSIC_ARP = [0, 2, 1, 3, 2, 3, 1, 2];
const MUSIC_EIGHTH = 0.3; // seconds per eighth note (~100 BPM)
const MUSIC_STEPS_PER_BAR = MUSIC_ARP.length;
const MUSIC_GAIN = 0.06;

// Tense variant for the final seconds: a faster, driving pulse that climbs.
const MUSIC_INTENSE_BASS = 110.0; // A2 pulse
const MUSIC_INTENSE_NOTES = [440.0, 523.25, 587.33, 659.25]; // A4 C5 D5 E5 (urgent)
const MUSIC_INTENSE_EIGHTH = 0.16;

/** @type {{ timer: ReturnType<typeof setInterval> | null, master: GainNode | null, nextTime: number, step: number, intense: boolean }} */
const music = { timer: null, master: null, nextTime: 0, step: 0, intense: false };

function playMusicTone(ctx, master, freq, start, duration, type, peak) {
  const end = start + duration;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(gain).connect(master);
  osc.start(start);
  osc.stop(end + 0.05);
}

function scheduleMusicNote(ctx, master) {
  const t = music.nextTime;
  if (music.intense) {
    // Driving pulse: a short bass hit plus a climbing note every eighth.
    playMusicTone(ctx, master, MUSIC_INTENSE_BASS, t, MUSIC_INTENSE_EIGHTH * 0.7, "sine", 0.9);
    const note = MUSIC_INTENSE_NOTES[music.step % MUSIC_INTENSE_NOTES.length];
    playMusicTone(ctx, master, note, t, MUSIC_INTENSE_EIGHTH * 0.75, "sawtooth", 0.4);
    music.step = (music.step + 1) % MUSIC_INTENSE_NOTES.length;
    music.nextTime += MUSIC_INTENSE_EIGHTH;
    return;
  }

  const bar = MUSIC_BARS[Math.floor(music.step / MUSIC_STEPS_PER_BAR) % MUSIC_BARS.length];
  const eighth = music.step % MUSIC_STEPS_PER_BAR;
  // Warm bass note held for the whole bar.
  if (eighth === 0) {
    playMusicTone(
      ctx,
      master,
      bar.bass,
      t,
      MUSIC_EIGHTH * MUSIC_STEPS_PER_BAR * 0.95,
      "sine",
      0.85
    );
  }
  // Bouncy arpeggio note, with a light swing on the off-beats.
  const swing = eighth % 2 === 1 ? MUSIC_EIGHTH * 0.12 : 0;
  playMusicTone(
    ctx,
    master,
    bar.notes[MUSIC_ARP[eighth]],
    t + swing,
    MUSIC_EIGHTH * 0.8,
    "triangle",
    0.5
  );
  music.step = (music.step + 1) % (MUSIC_BARS.length * MUSIC_STEPS_PER_BAR);
  music.nextTime += MUSIC_EIGHTH;
}

/**
 * Switches the running background music between the calm loop and the tense
 * final-seconds variant. No-op when music is not playing. Never throws.
 * @param {boolean} on
 */
export function setMusicIntense(on) {
  const next = !!on;
  if (music.intense === next) return;
  music.intense = next;
  // Realign the step counter so the new pattern starts cleanly.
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
    master.gain.exponentialRampToValueAtTime(MUSIC_GAIN, ctx.currentTime + 1.2);
    master.connect(ctx.destination);
    music.master = master;
    music.step = 0;
    music.intense = false;
    music.nextTime = ctx.currentTime + 0.1;

    const pump = () => {
      try {
        // Schedule a little ahead so playback stays seamless.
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
