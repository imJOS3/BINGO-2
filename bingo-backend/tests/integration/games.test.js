import { beforeAll, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import { guestToken, setupTestApp } from "../helpers/testApp.js";

let api;
let host;
let guest;

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const idOf = (token) => jwt.decode(token).id;

beforeAll(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  ({ api } = await setupTestApp());
  host = await guestToken(api, "Anfitrion");
  guest = await guestToken(api, "Jugadora");
});

describe("POST /api/game (create table)", () => {
  it("creates a public table, seats the host and returns a room code", async () => {
    const res = await api()
      .post("/api/game")
      .set(auth(host))
      .send({ game_name: "Mesa pública", game_time: 4, game_mode_id: 2 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      game_name: "Mesa pública",
      game_status: "active",
      game_mode_id: 2,
      game_time: 4,
      user_count: 1,
      creator_id: idOf(host),
    });
    expect(res.body.room_code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });

  it("requires a name", async () => {
    const res = await api().post("/api/game").set(auth(host)).send({});
    expect(res.status).toBe(400);
  });

  it("requires a 4–20 char key for private tables", async () => {
    const res = await api()
      .post("/api/game")
      .set(auth(host))
      .send({ game_name: "Privada", is_public: false, join_key: "abc" });
    expect(res.status).toBe(400);
  });
});

describe("private tables and join_key", () => {
  let table;

  beforeAll(async () => {
    const res = await api()
      .post("/api/game")
      .set(auth(host))
      .send({ game_name: "Mesa secreta", is_public: false, join_key: "clave123" });
    table = res.body;
  });

  it("returns the key to the host on creation", () => {
    expect(table.join_key).toBe("clave123");
  });

  it("never lists or shows the key to other players", async () => {
    const detail = await api().get(`/api/game/${table.id}`).set(auth(guest));
    expect(detail.status).toBe(200);
    expect(detail.body).not.toHaveProperty("join_key");
    expect(detail.body.has_join_key).toBe(true);

    const byCode = await api().get(`/api/game/search?q=${table.room_code}`);
    expect(JSON.stringify(byCode.body)).not.toContain("clave123");
  });

  it("rejects joining with a wrong key", async () => {
    const res = await api()
      .post(`/api/game/${table.id}/join`)
      .set(auth(guest))
      .send({ join_key: "incorrecta" });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("BAD_JOIN_KEY");
  });

  it("joins with the right key without echoing it back", async () => {
    const res = await api()
      .post(`/api/game/${table.id}/join`)
      .set(auth(guest))
      .send({ join_key: "clave123" });
    expect(res.status).toBe(200);
    expect(res.body.spectator).toBe(false);
    expect(res.body.game.user_count).toBe(2);
    expect(res.body.game).not.toHaveProperty("join_key");
  });

  it("is idempotent: joining twice keeps one seat", async () => {
    const res = await api()
      .post(`/api/game/${table.id}/join`)
      .set(auth(guest))
      .send({ join_key: "clave123" });
    expect(res.body.alreadyJoined).toBe(true);

    const players = await api().get(`/api/game/${table.id}/players`);
    const ids = players.body.players.map((p) => p.user_id);
    expect(ids.sort()).toEqual([idOf(host), idOf(guest)].sort());
    expect(players.body.players[0].User).toEqual({
      id: expect.any(Number),
      nickname: expect.any(String),
    });
    expect(JSON.stringify(players.body)).not.toMatch(/password|join_key|email/);
  });

  it("lets a player leave, freeing the seat", async () => {
    const res = await api().post(`/api/game/${table.id}/leave`).set(auth(guest)).send();
    expect(res.status).toBe(200);
    expect(res.body.game).not.toHaveProperty("join_key");
    expect(res.body.game.user_count).toBe(1);
  });
});

describe("GET /api/game/search", () => {
  it("requires a query", async () => {
    expect((await api().get("/api/game/search")).status).toBe(400);
  });
});
