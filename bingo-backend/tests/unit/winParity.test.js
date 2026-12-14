import { describe, expect, it } from "vitest";
import * as server from "../../utils/bingoCard/winPattern.js";
import * as client from "../../../bingo-frontend/src/utils/bingoWin.js";
import { generateBingoCard } from "../../utils/bingoCard/CardGenerator.js";
import { CARD_NUMBERS, marksFor, pattern } from "../helpers/cards.js";

/**
 * The server judges a claim against called balls; the client hint judges the
 * player's marks. When a player has marked exactly the called numbers on their
 * card, both must agree for every mode and pattern.
 */
const PATTERNS = [
  null,
  pattern(),
  pattern([0, 0], [4, 4]),
  pattern([2, 0], [2, 1], [2, 2], [2, 3], [2, 4]),
  [[true, true]], // partial / non 5x5
  "garbage",
];

let seed = 42;
const rng = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const randomCalled = (count) => {
  const all = Array.from({ length: 75 }, (_, i) => i + 1);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all.slice(0, count);
};

const verdicts = (card, called, mode, winPattern) => {
  const calledSet = new Set(called);
  const serverWins = server.hasBingo(card, calledSet, server.patternCells(mode, winPattern));
  const clientWins = client.checkBingoWin(
    { numbers: card },
    marksFor(called, card),
    mode,
    winPattern
  );
  return { serverWins, clientWins };
};

describe("server/client win check parity", () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9])("mode %i yields the same required cells", (mode) => {
    for (const p of PATTERNS) {
      expect(client.patternCells(mode, p)).toEqual(server.patternCells(mode, p));
    }
  });

  it("agrees on 3,000 random rounds across every mode and pattern", () => {
    let wins = 0;
    for (let round = 0; round < 3000; round++) {
      const card = generateBingoCard();
      const called = randomCalled(Math.floor(rng() * 76));
      const mode = 1 + Math.floor(rng() * 9);
      const p = PATTERNS[Math.floor(rng() * PATTERNS.length)];
      const { serverWins, clientWins } = verdicts(card, called, mode, p);
      expect(clientWins, `mode ${mode}, ${called.length} balls`).toBe(serverWins);
      if (serverWins) wins += 1;
    }
    // Sanity check: the sample must contain both outcomes.
    expect(wins).toBeGreaterThan(0);
    expect(wins).toBeLessThan(3000);
  });

  it("agrees on the edge case of an all-empty custom pattern (full card)", () => {
    const all = Object.values(CARD_NUMBERS).flat().filter(Number.isInteger);
    expect(verdicts(CARD_NUMBERS, all, 9, pattern())).toEqual({
      serverWins: true,
      clientWins: true,
    });
    expect(verdicts(CARD_NUMBERS, all.slice(1), 9, pattern())).toEqual({
      serverWins: false,
      clientWins: false,
    });
  });
});
