import { describe, expect, it } from "vitest";
import { buildLiveStats, getBingoLetter } from "../src/utils/bingoStats";

describe("getBingoLetter", () => {
  it.each([
    [1, "B"],
    [15, "B"],
    [16, "I"],
    [31, "N"],
    [60, "G"],
    [75, "O"],
    [0, ""],
    [76, ""],
  ])("%i → %s", (n, letter) => {
    expect(getBingoLetter(n)).toBe(letter);
  });
});

describe("buildLiveStats", () => {
  const stats = buildLiveStats([
    { number: 1 },
    { number: 2 },
    { number_called: 16 },
    { number: 75 },
    { number: 99 },
  ]);

  it("counts valid balls only", () => {
    expect(stats.total).toBe(4);
    expect(stats.remaining).toBe(71);
  });

  it("tracks letters, parity and halves", () => {
    expect(stats.letterCounts).toEqual({ B: 2, I: 1, N: 0, G: 0, O: 1 });
    expect(stats.hottestLetter).toBe("B");
    expect(stats).toMatchObject({ even: 2, odd: 2, low: 3, high: 1 });
  });

  it("lists the most recent balls first and what is left per letter", () => {
    expect(stats.last).toEqual([75, 16, 2, 1]);
    expect(stats.remainingByLetter.B).toHaveLength(13);
    expect(stats.remainingByLetter.N).toHaveLength(15);
  });

  it("handles an empty round", () => {
    expect(buildLiveStats().total).toBe(0);
  });
});
