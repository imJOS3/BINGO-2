import { describe, expect, it } from "vitest";
import { GAME_MODE_UI, checkBingoWin, patternCells } from "../src/utils/bingoWin";

const card = {
  numbers: {
    B: [1, 2, 3, 4, 5],
    I: [16, 17, 18, 19, 20],
    N: [31, 32, "FREE", 34, 35],
    G: [46, 47, 48, 49, 50],
    O: [61, 62, 63, 64, 65],
  },
};

const mark = (...keys) => Object.fromEntries(keys.map((k) => [k, true]));
const allMarks = () =>
  mark(
    ...Object.entries(card.numbers).flatMap(([l, col]) =>
      col.filter((n) => n !== "FREE").map((n) => `${l}-${n}`)
    )
  );
const grid = (...cells) => {
  const g = Array.from({ length: 5 }, () => Array(5).fill(false));
  for (const [r, c] of cells) g[r][c] = true;
  return g;
};

describe("checkBingoWin", () => {
  it("full card (mode 1) needs all 24 marks; FREE is implicit", () => {
    expect(checkBingoWin(card, allMarks(), 1)).toBe(true);
    const missing = allMarks();
    delete missing["O-65"];
    expect(checkBingoWin(card, missing, 1)).toBe(false);
  });

  it("right diagonal (mode 2) goes B0 → O4 through FREE", () => {
    expect(checkBingoWin(card, mark("B-1", "I-17", "G-49", "O-65"), 2)).toBe(true);
    expect(checkBingoWin(card, mark("B-1", "I-17", "G-49"), 2)).toBe(false);
  });

  it("left diagonal (mode 3) goes B4 → O0 through FREE", () => {
    expect(checkBingoWin(card, mark("B-5", "I-19", "G-47", "O-61"), 3)).toBe(true);
  });

  it.each([
    [4, "B", [1, 2, 3, 4, 5]],
    [5, "I", [16, 17, 18, 19, 20]],
    [6, "N", [31, 32, 34, 35]],
    [7, "G", [46, 47, 48, 49, 50]],
    [8, "O", [61, 62, 63, 64, 65]],
  ])("column mode %i (%s)", (mode, letter, numbers) => {
    const marks = mark(...numbers.map((n) => `${letter}-${n}`));
    expect(checkBingoWin(card, marks, mode)).toBe(true);
    delete marks[`${letter}-${numbers[0]}`];
    expect(checkBingoWin(card, marks, mode)).toBe(false);
  });

  it("custom pattern (mode 9) only needs its own cells", () => {
    const corners = grid([0, 0], [0, 4], [4, 0], [4, 4]);
    expect(checkBingoWin(card, mark("B-1", "O-61", "B-5", "O-65"), 9, corners)).toBe(true);
    expect(checkBingoWin(card, mark("B-1", "O-61", "B-5"), 9, corners)).toBe(false);
  });

  it("custom pattern with no cells falls back to the full card, like the server", () => {
    expect(patternCells(9, grid())).toHaveLength(25);
    expect(checkBingoWin(card, mark("B-1"), 9, grid())).toBe(false);
    expect(checkBingoWin(card, allMarks(), 9, grid())).toBe(true);
  });

  it("ignores marks for numbers that are not on the card", () => {
    expect(checkBingoWin(card, mark("B-6", "B-7", "B-8", "B-9", "B-10"), 4)).toBe(false);
  });

  it("returns false without a card", () => {
    expect(checkBingoWin(null, allMarks(), 1)).toBe(false);
    expect(checkBingoWin({}, allMarks(), 1)).toBe(false);
  });

  it("has UI copy for the nine modes", () => {
    expect(Object.keys(GAME_MODE_UI)).toHaveLength(9);
  });
});
