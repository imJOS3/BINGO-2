/** Deterministic card used across tests: column X holds its 5 lowest numbers. */
export const CARD_NUMBERS = {
  B: [1, 2, 3, 4, 5],
  I: [16, 17, 18, 19, 20],
  N: [31, 32, "FREE", 34, 35],
  G: [46, 47, 48, 49, 50],
  O: [61, 62, 63, 64, 65],
};

export const LETTERS = ["B", "I", "N", "G", "O"];

/** Numbers on the card for the given [letter, row] cells (FREE skipped). */
export const numbersFor = (cells, card = CARD_NUMBERS) =>
  cells.map(([letter, row]) => card[letter][row]).filter((n) => typeof n === "number");

/** Marks object in the client format: { "B-1": true, ... }. */
export const marksFor = (numbers, card = CARD_NUMBERS) => {
  const marks = {};
  for (const letter of LETTERS) {
    for (const n of card[letter]) {
      if (numbers.includes(n)) marks[`${letter}-${n}`] = true;
    }
  }
  return marks;
};

export const ALL_NUMBERS = LETTERS.flatMap((l) => CARD_NUMBERS[l]).filter(
  (n) => typeof n === "number"
);

/** Empty 5x5 boolean pattern with the given [row, col] cells on. */
export const pattern = (...cells) => {
  const grid = Array.from({ length: 5 }, () => Array(5).fill(false));
  for (const [r, c] of cells) grid[r][c] = true;
  return grid;
};
