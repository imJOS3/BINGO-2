import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import { guestToken, setupTestApp } from "../helpers/testApp.js";
import { setIO } from "../../socket.js";
import games from "../../model/games.js";
import UserGames from "../../model/UserGames.js";
import BingoCards from "../../model/bingoCards.js";
import CalledNumbers from "../../model/calledNumber.js";
import { callNextNumber, letterOf, stopBallCaller } from "../../services/ballCaller.js";
import { cancelTimeUp, runConsolationRaffle } from "../../services/roundTimer.js";

let api;
let host;
let guest;
const startedGames = [];
const emitted = [];

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const idOf = (token) => jwt.decode(token).id;

const fakeIO = {
  emit: (event, payload) => emitted.push({ event, payload }),
  to: () => ({ emit: (event, payload) => emitted.push({ event, payload }) }),
};

/** Host creates a private table, guest joins, both get cards, host starts. */
const startTable = async ({ mode = 4, time = 3 } = {}) => {
  const created = await api()
    .post("/api/game")
    .set(auth(host))
    .send({
      game_name: `Mesa ${startedGames.length}`,
      game_mode_id: mode,
      game_time: time,
      is_public: false,
      join_key: "clave123",
    });
  const id = created.body.id;
  await api().post(`/api/game/${id}/join`).set(auth(guest)).send({ join_key: "clave123" });
  for (const token of [host, guest]) {
    const card = await api().post("/api/generate-card").set(auth(token)).send({ game_id: id });
    expect(card.status).toBe(201);
  }
  const started = await api().post(`/api/games/${id}/start`).set(auth(host)).send();
  expect(started.status).toBe(200);
  startedGames.push(id);
  return id;
};

const cardOf = async (token, gameId) =>
  BingoCards.findOne({ where: { user_id: idOf(token), game_id: gameId } });

const callNumbers = async (gameId, numbers) => {
  const existing = new Set(
    (await CalledNumbers.findAll({ where: { game_id: gameId } })).map((r) => r.number_called)
  );
  for (const n of numbers) {
    if (!existing.has(n)) await CalledNumbers.create({ game_id: gameId, number_called: n });
  }
};

/** Moves the round clock so that `remainingMs` is left. */
const setRemaining = async (gameId, remainingMs) => {
  const game = await games.findByPk(gameId);
  const total = game.game_time * 60000;
  await game.update({ started_at: new Date(Date.now() - total + remainingMs) });
};

const columnB = (card) => card.numbers.B;

beforeAll(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  ({ api } = await setupTestApp());
  setIO(fakeIO);
  host = await guestToken(api, "Anfitrion");
  guest = await guestToken(api, "Jugadora");
});

afterAll(() => {
  for (const id of startedGames) {
    stopBallCaller(id);
    cancelTimeUp(id);
  }
  setIO(null);
});

describe("starting a round", () => {
  it("only the host can start", async () => {
    const created = await api().post("/api/game").set(auth(host)).send({ game_name: "Solo host" });
    const res = await api().post(`/api/games/${created.body.id}/start`).set(auth(guest)).send();
    expect(res.status).toBe(403);
  });

  it("moves the table to in_progress and sets the server clock", async () => {
    const id = await startTable();
    const game = await games.findByPk(id);
    expect(game.game_status).toBe("in_progress");
    expect(game.started_at).toBeInstanceOf(Date);
  });
});

describe("ball caller", () => {
  it("draws unique balls 1–75 with the right letter, then stops at 75", async () => {
    const id = await startTable();
    await CalledNumbers.destroy({ where: { game_id: id } });
    const seen = new Set();
    for (let i = 0; i < 75; i++) {
      const result = await callNextNumber(id);
      expect(result.number).toBeGreaterThanOrEqual(1);
      expect(result.number).toBeLessThanOrEqual(75);
      expect(result.letter).toBe(letterOf(result.number));
      seen.add(result.number);
    }
    expect(seen.size).toBe(75);
    expect((await callNextNumber(id)).allCalled).toBe(true);
    expect(emitted.some((e) => e.event === "numberCalled" && e.payload.gameId === id)).toBe(true);
  });

  it("does not call balls for tables that are not in progress", async () => {
    const created = await api().post("/api/game").set(auth(host)).send({ game_name: "En espera" });
    expect((await callNextNumber(created.body.id)).invalidStatus).toBe(true);
    expect((await callNextNumber(999999)).notFound).toBe(true);
  });

  it.each([
    [1, "B"],
    [30, "I"],
    [45, "N"],
    [46, "G"],
    [75, "O"],
    [0, ""],
  ])("letterOf(%i) is %s", (n, letter) => {
    expect(letterOf(n)).toBe(letter);
  });
});

describe("claiming bingo", () => {
  let id;

  beforeAll(async () => {
    id = await startTable({ mode: 4 });
    await CalledNumbers.destroy({ where: { game_id: id } });
  });

  it("a false claim before the last minute only returns an error", async () => {
    const res = await api().post(`/api/games/${id}/claim-win`).set(auth(guest)).send();
    expect(res.status).toBe(400);
    expect(res.body.eliminated).toBe(false);
    const seat = await UserGames.findOne({ where: { game_id: id, user_id: idOf(guest) } });
    expect(seat.eliminated_at).toBeNull();
  });

  it("is judged against called balls, not client marks", async () => {
    const card = await cardOf(guest, id);
    // Marks claim the whole column B, but the balls were never called.
    const marks = Object.fromEntries(columnB(card).map((n) => [`B-${n}`, true]));
    await card.update({ marked_numbers: marks });
    const res = await api().post(`/api/games/${id}/claim-win`).set(auth(guest)).send();
    expect(res.status).toBe(400);
  });

  it("a valid claim wins the round and broadcasts gameWon without the key", async () => {
    await callNumbers(id, columnB(await cardOf(guest, id)));
    const res = await api().post(`/api/games/${id}/claim-win`).set(auth(guest)).send();
    expect(res.status).toBe(200);
    expect(res.body.winner.id).toBe(idOf(guest));

    const game = await games.findByPk(id);
    expect(game.game_status).toBe("completed");
    expect(game.winner_id).toBe(idOf(guest));

    const won = emitted.find((e) => e.event === "gameWon" && e.payload.gameId === id);
    expect(won).toBeTruthy();
    expect(won.payload.game).not.toHaveProperty("join_key");
  });

  it("a second claim after the round ended is reported as already finished", async () => {
    const res = await api().post(`/api/games/${id}/claim-win`).set(auth(host)).send();
    expect(res.body.alreadyFinished).toBe(true);
  });
});

describe("Bingo o nada (last minute) and consolation raffle", () => {
  let id;

  beforeAll(async () => {
    id = await startTable({ mode: 1 });
    await CalledNumbers.destroy({ where: { game_id: id } });
    await setRemaining(id, 30000);
  });

  it("a false claim in the last minute eliminates the player", async () => {
    const res = await api().post(`/api/games/${id}/claim-win`).set(auth(guest)).send();
    expect(res.status).toBe(400);
    expect(res.body.eliminated).toBe(true);
    expect(emitted.some((e) => e.event === "playerEliminated" && e.payload.gameId === id)).toBe(
      true
    );
  });

  it("an eliminated player cannot claim again", async () => {
    const res = await api().post(`/api/games/${id}/claim-win`).set(auth(guest)).send();
    expect(res.status).toBe(403);
    expect(res.body.eliminated).toBe(true);
  });

  it("the raffle skips a round that still has time left", async () => {
    expect((await runConsolationRaffle(id)).skipped).toBe(true);
    cancelTimeUp(id);
  });

  it("at 00:00 the raffle gives 1 + valid marks tickets, 0 to the eliminated", async () => {
    const hostCard = await cardOf(host, id);
    const [b1, b2, b3] = columnB(hostCard);
    await callNumbers(id, [b1, b2]);
    await hostCard.update({
      marked_numbers: { [`B-${b1}`]: true, [`B-${b2}`]: true, [`B-${b3}`]: true },
    });
    await setRemaining(id, 0);

    const payload = await runConsolationRaffle(id);

    const byId = Object.fromEntries(payload.participants.map((p) => [p.userId, p]));
    expect(byId[idOf(host)]).toMatchObject({ marks: 2, tickets: 3, eliminated: false });
    expect(byId[idOf(guest)]).toMatchObject({ tickets: 0, eliminated: true });
    expect(payload.totalTickets).toBe(3);
    expect(payload.winner.id).toBe(idOf(host));
    expect(payload.game).not.toHaveProperty("join_key");

    const game = await games.findByPk(id);
    expect(game.game_status).toBe("completed");
    expect(game.winner_id).toBe(idOf(host));
  });
});
