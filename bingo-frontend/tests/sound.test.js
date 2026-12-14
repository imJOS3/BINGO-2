import { describe, expect, it, vi } from "vitest";
import { MUTE_STORAGE_KEY, SOUNDS, playSound, readMuted, writeMuted } from "../src/utils/sound";

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
  };
}

function fakeContext() {
  const param = () => ({ setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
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
    createGain: vi.fn(() => ({ gain: param(), connect: (node) => node })),
  };
  return ctx;
}

describe("mute preference", () => {
  it("defaults to not muted and persists changes", () => {
    const storage = memoryStorage();
    expect(readMuted(storage)).toBe(false);
    writeMuted(true, storage);
    expect(storage.getItem(MUTE_STORAGE_KEY)).toBe("1");
    expect(readMuted(storage)).toBe(true);
    writeMuted(false, storage);
    expect(readMuted(storage)).toBe(false);
  });

  it("survives a storage that throws", () => {
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    };
    expect(readMuted(broken)).toBe(false);
    expect(() => writeMuted(true, broken)).not.toThrow();
  });
});

describe("playSound", () => {
  it("schedules one oscillator per tone", () => {
    const ctx = fakeContext();
    expect(playSound("winner", { muted: false, ctx })).toBe(true);
    expect(ctx.createOscillator).toHaveBeenCalledTimes(SOUNDS.winner.length);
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
