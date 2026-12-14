import { describe, expect, it } from "vitest";
import {
  asPublic,
  keysMatch,
  normalizeJoinKey,
  resolveJoinKey,
  toClientGame,
} from "../../utils/gamePublic.js";

describe("toClientGame", () => {
  const game = { id: 1, creator_id: 7, join_key: "secret", game_name: "Mesa" };

  it("never exposes join_key to non-hosts", () => {
    const json = toClientGame(game);
    expect(json).not.toHaveProperty("join_key");
    expect(json.has_join_key).toBe(true);
    expect(toClientGame(game, { viewerId: 8 })).not.toHaveProperty("join_key");
  });

  it("shows join_key to the host or when explicitly requested", () => {
    expect(toClientGame(game, { viewerId: "7" }).join_key).toBe("secret");
    expect(toClientGame(game, { includeKey: true }).join_key).toBe("secret");
  });

  it("serializes Sequelize instances and does not mutate the input", () => {
    const instance = { get: () => ({ ...game }) };
    expect(toClientGame(instance)).not.toHaveProperty("join_key");
    toClientGame(game);
    expect(game.join_key).toBe("secret");
  });

  it("passes through empty values", () => {
    expect(toClientGame(null)).toBeNull();
  });
});

describe("join key helpers", () => {
  it("validates key length (4–20)", () => {
    expect(resolveJoinKey(" abcd ")).toBe("abcd");
    expect(() => resolveJoinKey("abc")).toThrow();
    expect(() => resolveJoinKey("x".repeat(21))).toThrow();
  });

  it("compares trimmed keys and rejects empty stored keys", () => {
    expect(keysMatch("abcd", " abcd ")).toBe(true);
    expect(keysMatch("abcd", "abce")).toBe(false);
    expect(keysMatch("", "")).toBe(false);
    expect(normalizeJoinKey(undefined)).toBe("");
  });

  it("treats only explicit false-like values as private", () => {
    for (const v of [false, "false", 0, "0"]) expect(asPublic(v)).toBe(false);
    for (const v of [true, "true", 1, undefined, null]) expect(asPublic(v)).toBe(true);
  });
});
