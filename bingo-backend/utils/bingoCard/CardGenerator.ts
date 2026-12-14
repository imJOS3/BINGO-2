import type { CardNumbers } from "../../types/models.js";

const randomUnique = (min: number, max: number, count: number): number[] => {
  const numbers = new Set<number>();
  while (numbers.size < count) {
    numbers.add(Math.floor(Math.random() * (max - min + 1)) + min);
  }
  return Array.from(numbers);
};

/** Random 5x5 card: B 1–15, I 16–30, N 31–45 (FREE center), G 46–60, O 61–75. */
export const generateBingoCard = (): CardNumbers => {
  const N: Array<number | "FREE"> = randomUnique(31, 45, 4);
  N.splice(2, 0, "FREE");

  return {
    B: randomUnique(1, 15, 5),
    I: randomUnique(16, 30, 5),
    N,
    G: randomUnique(46, 60, 5),
    O: randomUnique(61, 75, 5),
  };
};
