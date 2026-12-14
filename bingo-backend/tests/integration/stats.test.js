import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import Game from "../../model/games.js";
import { getPublicStats, resetStatsCache, STATS_TTL_MS } from "../../services/stats.js";
import { guestToken, setupTestApp } from "../helpers/testApp.js";

let api;
let host;

const auth = (token) => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  ({ api } = await setupTestApp());
  host = await guestToken(api, "Estadistica");
  await guestToken(api, "Mirona");
  const played = await api()
    .post("/api/game")
    .set(auth(host))
    .send({ game_name: "Mesa jugada", game_time: 3, game_mode_id: 1 });
  await api()
    .post("/api/game")
    .set(auth(host))
    .send({ game_name: "Mesa vacía", game_time: 3, game_mode_id: 1 });
  await Game.update(
    { started_at: new Date(), winner_id: played.body.creator_id, game_status: "completed" },
    { where: { id: played.body.id } }
  );
});

beforeEach(() => resetStatsCache());

describe("GET /api/stats", () => {
  it("is public and returns only aggregate counts", async () => {
    const res = await api().get("/api/stats");

    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toContain("max-age=60");
    expect(Object.keys(res.body).sort()).toEqual(
      ["generatedAt", "players", "tablesCreated", "tablesPlayed", "tablesWithWinner"].sort()
    );
    expect(res.body).toMatchObject({
      tablesCreated: 2,
      tablesPlayed: 1,
      players: 2,
      tablesWithWinner: 1,
    });
  });

  it("caches the snapshot for the TTL", async () => {
    const first = await getPublicStats(1_000);
    await api()
      .post("/api/game")
      .set(auth(host))
      .send({ game_name: "Mesa nueva", game_time: 3, game_mode_id: 1 });

    expect(await getPublicStats(1_000 + STATS_TTL_MS - 1)).toBe(first);
    const fresh = await getPublicStats(1_000 + STATS_TTL_MS + 1);
    expect(fresh.tablesCreated).toBe(first.tablesCreated + 1);
  });

  it("answers 503 when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const spy = vi.spyOn(Game, "count").mockRejectedValueOnce(new Error("db down"));

    const res = await api().get("/api/stats");

    expect(res.status).toBe(503);
    expect(res.body.code).toBe("STATS_UNAVAILABLE");
    spy.mockRestore();
  });
});
