import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MUSIC_MUTE_KEY,
  SFX_MUTE_KEY,
  SOUNDS,
  isMusicPlaying,
  playCountdownTick,
  playSound,
  readMusicMuted,
  readSfxMuted,
  setMusicIntense,
  startMusic,
  stopMusic,
  writeMusicMuted,
  writeSfxMuted,
} from "../src/utils/sound";

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
  };
}

function fakeContext() {
  const param = () => ({
    value: 0.1,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  });
  const ctx = {
    state: "running",
    currentTime: 0,
    destination: {},
    resume: vi.fn(),
    createOscillator: vi.fn(() => ({
      type: "sine",
      frequency: param(),
      connect: (node) => node,
      start: vi.fn(),
      stop: vi.fn(),
    })),
    createGain: vi.fn(() => ({ gain: param(), connect: (node) => node, disconnect: vi.fn() })),
  };
  return ctx;
}

afterEach(() => {
  stopMusic();
  vi.useRealTimers();
});

describe("mute preferences", () => {
  it("keep sfx and music independent and persist changes", () => {
    const storage = memoryStorage();
    expect(readSfxMuted(storage)).toBe(false);
    expect(readMusicMuted(storage)).toBe(false);

    writeSfxMuted(true, storage);
    expect(storage.getItem(SFX_MUTE_KEY)).toBe("1");
    expect(readSfxMuted(storage)).toBe(true);
    // Music stays untouched.
    expect(readMusicMuted(storage)).toBe(false);

    writeMusicMuted(true, storage);
    expect(storage.getItem(MUSIC_MUTE_KEY)).toBe("1");
    expect(readMusicMuted(storage)).toBe(true);

    writeSfxMuted(false, storage);
    expect(readSfxMuted(storage)).toBe(false);
    expect(readMusicMuted(storage)).toBe(true);
  });

  it("survive a storage that throws", () => {
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    };
    expect(readSfxMuted(broken)).toBe(false);
    expect(readMusicMuted(broken)).toBe(false);
    expect(() => writeSfxMuted(true, broken)).not.toThrow();
    expect(() => writeMusicMuted(true, broken)).not.toThrow();
  });
});

describe("playSound", () => {
  it("schedules at least one oscillator per tone voice", () => {
    const ctx = fakeContext();
    expect(playSound("winner", { muted: false, ctx })).toBe(true);
    // Voices may layer detuned oscillators, so expect at least one each.
    expect(ctx.createOscillator.mock.calls.length).toBeGreaterThanOrEqual(SOUNDS.winner.length);
  });

  it("does nothing when muted", () => {
    const ctx = fakeContext();
    expect(playSound("ball", { muted: true, ctx })).toBe(false);
    expect(ctx.createOscillator).not.toHaveBeenCalled();
  });

  it("ignores unknown sounds and missing audio support", () => {
    expect(playSound("nope", { muted: false, ctx: fakeContext() })).toBe(false);
    expect(playSound("ball", { muted: false, ctx: null })).toBe(false);
  });

  it("resumes a suspended context and never throws", () => {
    const ctx = fakeContext();
    ctx.state = "suspended";
    expect(playSound("bingo", { muted: false, ctx })).toBe(true);
    expect(ctx.resume).toHaveBeenCalled();
    ctx.createOscillator = () => {
      throw new Error("boom");
    };
    expect(playSound("bingo", { muted: false, ctx })).toBe(false);
  });
});

describe("background music", () => {
  it("does not start when muted", () => {
    const ctx = fakeContext();
    expect(startMusic({ muted: true, ctx })).toBe(false);
    expect(isMusicPlaying()).toBe(false);
  });

  it("does nothing without audio support", () => {
    expect(startMusic({ muted: false, ctx: null })).toBe(false);
    expect(isMusicPlaying()).toBe(false);
  });

  it("starts, schedules notes and stops cleanly", () => {
    vi.useFakeTimers();
    const ctx = fakeContext();
    expect(startMusic({ muted: false, ctx })).toBe(true);
    expect(isMusicPlaying()).toBe(true);
    expect(ctx.createOscillator).toHaveBeenCalled();
    stopMusic();
    expect(isMusicPlaying()).toBe(false);
  });

  it("does not stack a second loop while already playing", () => {
    vi.useFakeTimers();
    const ctx = fakeContext();
    expect(startMusic({ muted: false, ctx })).toBe(true);
    expect(startMusic({ muted: false, ctx })).toBe(true);
    expect(isMusicPlaying()).toBe(true);
    stopMusic();
  });

  it("toggling intensity never throws, playing or not", () => {
    expect(() => setMusicIntense(true)).not.toThrow();
    vi.useFakeTimers();
    const ctx = fakeContext();
    startMusic({ muted: false, ctx });
    expect(() => setMusicIntense(true)).not.toThrow();
    expect(() => setMusicIntense(false)).not.toThrow();
    stopMusic();
  });
});

describe("playCountdownTick", () => {
  it("does nothing when muted", () => {
    expect(playCountdownTick(5, { muted: true, ctx: fakeContext() })).toBe(false);
  });

  it("schedules a tone over the final seconds", () => {
    const ctx = fakeContext();
    expect(playCountdownTick(7, { muted: false, ctx })).toBe(true);
    expect(ctx.createOscillator).toHaveBeenCalled();
  });

  it("uses a punchier, lower-reinforced tone in the last three seconds", () => {
    const ctx = fakeContext();
    expect(playCountdownTick(2, { muted: false, ctx })).toBe(true);
    // Last 3s add a sub-octave voice, so more oscillators than earlier ticks.
    expect(ctx.createOscillator.mock.calls.length).toBeGreaterThan(2);
  });
});
