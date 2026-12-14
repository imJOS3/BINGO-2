import { describe, expect, it, vi } from "vitest";
import {
  generateBingoBall,
  generateBingoCard,
  generateRandomBingoBalls,
  getBallVariants,
  numberRangeForLetter,
} from "../src/utils/bingoUtils";
import { backdropClose } from "../src/utils/modal";

const inRange = ({ letter, number }) => {
  const { start, end } = numberRangeForLetter(letter);
  return number >= start && number <= end;
};

describe("numberRangeForLetter", () => {
  it("maps letters to their 15-number ranges", () => {
    expect(numberRangeForLetter("B")).toEqual({ start: 1, end: 15 });
    expect(numberRangeForLetter("O")).toEqual({ start: 61, end: 75 });
    expect(numberRangeForLetter("?")).toEqual({ start: 1, end: 15 });
  });
});

describe("generateRandomBingoBalls", () => {
  it("includes every letter when count >= 5", () => {
    const balls = generateRandomBingoBalls(8);
    expect(balls).toHaveLength(8);
    expect(new Set(balls.map((b) => b.letter)).size).toBe(5);
    expect(balls.every(inRange)).toBe(true);
  });

  it("uses distinct letters when count < 5", () => {
    const balls = generateRandomBingoBalls(3);
    expect(new Set(balls.map((b) => b.letter)).size).toBe(3);
  });

  it("is deterministic for a seed (number or string)", () => {
    expect(generateRandomBingoBalls(5, { seed: 7 })).toEqual(
      generateRandomBingoBalls(5, { seed: 7 })
    );
    expect(generateRandomBingoBalls(5, { seed: "mesa" })).toEqual(
      generateRandomBingoBalls(5, { seed: "mesa" })
    );
  });

  it("can keep B-I-N-G-O order", () => {
    const balls = generateRandomBingoBalls(5, { seed: 1, keepLetterOrder: true });
    expect(balls.map((b) => b.letter)).toEqual(["B", "I", "N", "G", "O"]);
  });
});

describe("generateBingoCard (home decoration)", () => {
  it("builds 5 unique-number columns with FREE in the center", () => {
    const card = generateBingoCard();
    expect(card).toHaveLength(5);
    expect(card[2][2]).toBe("FREE");
    card.forEach((column, i) => {
      const numbers = column.filter((n) => n !== "FREE");
      expect(new Set(numbers).size).toBe(numbers.length);
      numbers.forEach((n) => {
        expect(n).toBeGreaterThanOrEqual(i * 15 + 1);
        expect(n).toBeLessThanOrEqual(i * 15 + 15);
      });
    });
  });
});

describe("generateBingoBall", () => {
  it("returns an unused ball and records it", () => {
    const used = new Set([1, 2, 3]);
    const setUsed = vi.fn();
    const ball = generateBingoBall(used, setUsed);
    expect(used.has(ball.num)).toBe(false);
    expect(inRange({ letter: ball.letter, number: ball.num })).toBe(true);
    expect(setUsed).toHaveBeenCalledOnce();
    expect(setUsed.mock.calls[0][0](new Set()).has(ball.num)).toBe(true);
  });

  it("exposes the three animation stages", () => {
    expect(Object.keys(getBallVariants())).toEqual(["entering", "stopped", "exiting"]);
  });
});

describe("backdropClose", () => {
  it("closes only on clicks on the backdrop itself", () => {
    const onClose = vi.fn();
    const handler = backdropClose(onClose);
    const target = {};
    handler({ target, currentTarget: {} });
    expect(onClose).not.toHaveBeenCalled();
    handler({ target, currentTarget: target });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("does nothing when disabled", () => {
    expect(backdropClose(() => {}, true)).toBeUndefined();
  });
});
