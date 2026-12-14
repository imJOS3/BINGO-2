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
  // Soft "pop" when a new ball is drawn.
  ball: [
    { freq: 660, at: 0, duration: 0.09, type: "triangle", gain: 0.18 },
    { freq: 990, at: 0.07, duration: 0.12, type: "triangle", gain: 0.14 },
  ],
  // Light click when the player marks a number on their card.
  mark: [{ freq: 880, at: 0, duration: 0.06, type: "sine", gain: 0.12 }],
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

// --- Background music ---------------------------------------------------------

// A calm four-chord loop (Am – F – C – G), arpeggiated softly. Frequencies in Hz.
const MUSIC_CHORDS = [
  [220.0, 261.63, 329.63], // Am
  [174.61, 220.0, 261.63], // F
  [196.0, 261.63, 329.63], // C/G
  [196.0, 246.94, 293.66], // G
];
const MUSIC_BEAT = 0.5; // seconds per arpeggio note
const MUSIC_NOTES_PER_CHORD = 4;
const MUSIC_GAIN = 0.07;

/** @type {{ timer: ReturnType<typeof setInterval> | null, master: GainNode | null, nextTime: number, step: number }} */
const music = { timer: null, master: null, nextTime: 0, step: 0 };

function scheduleMusicNote(ctx, master) {
  const chord = MUSIC_CHORDS[Math.floor(music.step / MUSIC_NOTES_PER_CHORD) % MUSIC_CHORDS.length];
  const noteInChord = music.step % MUSIC_NOTES_PER_CHORD;
  // Walk up the chord then rest on the root again for a gentle shape.
  const freq = chord[noteInChord % chord.length];
  const start = music.nextTime;
  const end = start + MUSIC_BEAT * 0.9;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.9, start + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(gain).connect(master);
  osc.start(start);
  osc.stop(end + 0.05);
  music.step = (music.step + 1) % (MUSIC_CHORDS.length * MUSIC_NOTES_PER_CHORD);
  music.nextTime += MUSIC_BEAT;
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
