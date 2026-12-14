import { describe, expect, it } from "vitest";
import { generateBingoCard } from "../../utils/bingoCard/CardGenerator.js";

const RANGES = { B: [1, 15], I: [16, 30], N: [31, 45], G: [46, 60], O: [61, 75] };

describe("generateBingoCard", () => {
  const cards = Array.from({ length: 200 }, () => generateBingoCard());

  it("builds a 5x5 card with columns B-I-N-G-O", () => {
    for (const card of cards) {
      expect(Object.keys(card)).toEqual(["B", "I", "N", "G", "O"]);
      for (const column of Object.values(card)) expect(column).toHaveLength(5);
    }
  });

  it("puts FREE in the center cell", () => {
    for (const card of cards) expect(card.N[2]).toBe("FREE");
  });

  it("keeps every number inside its column range", () => {
    for (const card of cards) {
      for (const [letter, [min, max]] of Object.entries(RANGES)) {
        for (const value of card[letter]) {
          if (value === "FREE") continue;
          expect(value).toBeGreaterThanOrEqual(min);
          expect(value).toBeLessThanOrEqual(max);
        }
      }
    }
  });

  it("never repeats a number on the same card", () => {
    for (const card of cards) {
      const numbers = Object.values(card)
        .flat()
        .filter((v) => v !== "FREE");
      expect(numbers).toHaveLength(24);
      expect(new Set(numbers).size).toBe(24);
    }
  });
});
