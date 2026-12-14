import { describe, expect, it } from "vitest";
import {
  LETTERS,
  MODE_PATTERNS,
  countActiveCells,
  emptyPattern,
  getModeLabel,
  getPatternForGameMode,
  toggleCell,
  toggleColumn,
  toggleRow,
} from "../src/components/game/create/ModePatternPicker";
import { patternCells } from "../src/utils/bingoWin";

const toCells = (grid) => {
  const cells = [];
  grid.forEach((row, r) => row.forEach((on, c) => on && cells.push([LETTERS[c], r])));
  return cells;
};
const sorted = (cells) => cells.map((c) => c.join("")).sort();

describe("MODE_PATTERNS (UI previews)", () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])(
    "mode %i preview matches the cells the win check requires",
    (id) => {
      const preview = MODE_PATTERNS.find((m) => m.id === id).cells;
      expect(sorted(toCells(preview))).toEqual(sorted(patternCells(id)));
    }
  );

  it("uses the stored custom pattern for mode 9", () => {
    const custom = emptyPattern();
    custom[1][1] = true;
    expect(countActiveCells(getPatternForGameMode(9, custom))).toBe(1);
  });

  it("falls back to the full card for unknown modes", () => {
    expect(countActiveCells(getPatternForGameMode(99))).toBe(25);
    expect(getModeLabel(99)).toBe("Bingo");
  });
});

describe("pattern editing helpers", () => {
  it("toggles single cells without mutating the input", () => {
    const base = emptyPattern();
    const next = toggleCell(base, 2, 3);
    expect(next[2][3]).toBe(true);
    expect(base[2][3]).toBe(false);
  });

  it("fills a row, then clears it when already full", () => {
    const full = toggleRow(emptyPattern(), 0);
    expect(full[0].every(Boolean)).toBe(true);
    expect(toggleRow(full, 0)[0].some(Boolean)).toBe(false);
  });

  it("fills a column, then clears it when already full", () => {
    const full = toggleColumn(emptyPattern(), 4);
    expect(full.every((row) => row[4])).toBe(true);
    expect(toggleColumn(full, 4).some((row) => row[4])).toBe(false);
  });
});
