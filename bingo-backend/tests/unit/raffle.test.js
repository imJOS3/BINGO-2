import { describe, expect, it } from "vitest";
import { drawWinner, ticketsFor } from "../../utils/raffle.js";

describe("ticketsFor", () => {
  it("gives one free ticket plus one per valid mark", () => {
    expect(ticketsFor({ eliminated: false, marks: 0 })).toBe(1);
    expect(ticketsFor({ eliminated: false, marks: 7 })).toBe(8);
  });

  it("gives eliminated players zero tickets", () => {
    expect(ticketsFor({ eliminated: true, marks: 12 })).toBe(0);
  });
});

describe("drawWinner", () => {
  const players = [
    { userId: 1, tickets: 1 },
    { userId: 2, tickets: 3 },
    { userId: 3, tickets: 0 },
  ];

  it("returns null when nobody has tickets", () => {
    expect(drawWinner([])).toBeNull();
    expect(drawWinner([{ userId: 1, tickets: 0 }])).toBeNull();
  });

  it("maps the roll onto ticket ranges", () => {
    // total = 4 → [0,1) player 1, [1,4) player 2
    expect(drawWinner(players, () => 0).userId).toBe(1);
    expect(drawWinner(players, () => 0.24).userId).toBe(1);
    expect(drawWinner(players, () => 0.25).userId).toBe(2);
    expect(drawWinner(players, () => 0.99).userId).toBe(2);
  });

  it("never picks a participant with zero tickets", () => {
    for (let i = 0; i < 1000; i++) expect(drawWinner(players).userId).not.toBe(3);
  });

  it("weights the draw by tickets", () => {
    const wins = { 1: 0, 2: 0 };
    let seed = 1;
    const rng = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 4000; i++) wins[drawWinner(players, rng).userId] += 1;
    expect(wins[2] / wins[1]).toBeGreaterThan(2.5);
    expect(wins[2] / wins[1]).toBeLessThan(3.5);
  });
});
