import { describe, expect, it } from "vitest";
import { countValidMarks, hasBingo, patternCells } from "../../utils/bingoCard/winPattern.js";
import { ALL_NUMBERS, CARD_NUMBERS, marksFor, numbersFor, pattern } from "../helpers/cards.js";

const called = (numbers) => new Set(numbers);

describe("patternCells", () => {
  it("mode 1 (full card) requires all 25 cells", () => {
    expect(patternCells(1)).toHaveLength(25);
  });

  it.each([
    [
      2,
      [
        ["B", 0],
        ["I", 1],
        ["N", 2],
        ["G", 3],
        ["O", 4],
      ],
    ],
    [
      3,
      [
        ["B", 4],
        ["I", 3],
        ["N", 2],
        ["G", 1],
        ["O", 0],
      ],
    ],
  ])("mode %i returns the expected diagonal", (mode, expected) => {
    expect(patternCells(mode)).toEqual(expected);
  });

  it.each([
    [4, "B"],
    [5, "I"],
    [6, "N"],
    [7, "G"],
    [8, "O"],
  ])("mode %i returns column %s", (mode, letter) => {
    const cells = patternCells(mode);
    expect(cells).toHaveLength(5);
    expect(cells.every(([l]) => l === letter)).toBe(true);
    expect(cells.map(([, row]) => row)).toEqual([0, 1, 2, 3, 4]);
  });

  it("mode 9 uses the custom pattern cells", () => {
    expect(patternCells(9, pattern([0, 0], [4, 4]))).toEqual([
      ["B", 0],
      ["O", 4],
    ]);
  });

  it("mode 9 with an empty or invalid pattern falls back to the full card", () => {
    expect(patternCells(9, pattern())).toHaveLength(25);
    expect(patternCells(9, null)).toHaveLength(25);
    expect(patternCells(9, "not-a-pattern")).toHaveLength(25);
  });

  it("unknown or missing modes default to the full card", () => {
    expect(patternCells(undefined)).toHaveLength(25);
    expect(patternCells("abc")).toHaveLength(25);
    expect(patternCells(42)).toHaveLength(25);
  });
});

describe("hasBingo", () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])("mode %i wins once every required ball is called", (mode) => {
    const cells = patternCells(mode);
    const needed = numbersFor(cells);
    expect(hasBingo(CARD_NUMBERS, called(needed), cells)).toBe(true);
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8])("mode %i does not win with one ball missing", (mode) => {
    const cells = patternCells(mode);
    const needed = numbersFor(cells);
    expect(hasBingo(CARD_NUMBERS, called(needed.slice(1)), cells)).toBe(false);
  });

  it("the FREE cell counts as covered (column N needs only 4 balls)", () => {
    const cells = patternCells(6);
    expect(hasBingo(CARD_NUMBERS, called([31, 32, 34, 35]), cells)).toBe(true);
  });

  it("judges against called balls, ignoring numbers that were never called", () => {
    const cells = patternCells(4);
    expect(hasBingo(CARD_NUMBERS, called([1, 2, 3, 4, 70]), cells)).toBe(false);
  });

  it("custom pattern (mode 9) wins only when its cells are called", () => {
    const cells = patternCells(9, pattern([0, 0], [0, 4], [2, 2], [4, 0], [4, 4]));
    expect(hasBingo(CARD_NUMBERS, called([1, 61, 5, 65]), cells)).toBe(true);
    expect(hasBingo(CARD_NUMBERS, called([1, 61, 5]), cells)).toBe(false);
  });

  it("returns false for a missing card or empty cell list", () => {
    expect(hasBingo(null, called(ALL_NUMBERS), patternCells(1))).toBe(false);
    expect(hasBingo(CARD_NUMBERS, called(ALL_NUMBERS), [])).toBe(false);
  });
});

describe("countValidMarks", () => {
  it("counts only marks placed on called numbers", () => {
    const marks = marksFor([1, 2, 16, 70]);
    expect(countValidMarks(CARD_NUMBERS, called([1, 16]), marks)).toBe(2);
  });

  it("ignores the FREE marker and malformed keys", () => {
    const marks = { __free: true, "B-1": true, nonsense: true, "X-2": true };
    expect(countValidMarks(CARD_NUMBERS, called([1, 2]), marks)).toBe(1);
  });

  it("ignores marks set to false", () => {
    expect(countValidMarks(CARD_NUMBERS, called([1, 2]), { "B-1": true, "B-2": false })).toBe(1);
  });

  it("accepts JSON strings for marks and card", () => {
    const marks = JSON.stringify(marksFor([1, 2, 3]));
    expect(countValidMarks(JSON.stringify(CARD_NUMBERS), called([1, 2, 3]), marks)).toBe(3);
  });

  it("returns 0 for missing, invalid or array marks", () => {
    expect(countValidMarks(CARD_NUMBERS, called([1]), null)).toBe(0);
    expect(countValidMarks(CARD_NUMBERS, called([1]), "{broken")).toBe(0);
    expect(countValidMarks(CARD_NUMBERS, called([1]), ["B-1"])).toBe(0);
  });

  it("returns 0 when no mark matches a called number", () => {
    expect(countValidMarks(CARD_NUMBERS, called([75]), marksFor([1, 2]))).toBe(0);
  });
});
