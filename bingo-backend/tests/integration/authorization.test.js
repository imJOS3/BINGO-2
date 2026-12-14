import { beforeAll, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import { guestToken, setupTestApp } from "../helpers/testApp.js";

let api;
let host;
let guest;
let table;

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const idOf = (token) => jwt.decode(token).id;

beforeAll(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  ({ api } = await setupTestApp());
  host = await guestToken(api, "Anfitrion");
  guest = await guestToken(api, "Intrusa");
  const res = await api()
    .post("/api/game")
    .set(auth(host))
    .send({ game_name: "Privada", is_public: false, join_key: "clave123" });
  table = res.body;
});

describe("write endpoints require a JWT", () => {
  it.each([
    ["post", "/api/game"],
    ["post", "/api/game/1/join"],
    ["post", "/api/game/1/leave"],
    ["post", "/api/games/1/start"],
    ["post", "/api/games/1/claim-win"],
    ["post", "/api/generate-card"],
    ["post", "/api/called-number/1"],
    ["patch", "/api/bingo-cards/1/1/marks"],
  ])("%s %s → 401 without a token", async (method, path) => {
    const res = await api()[method](path).send({ user_id: 1, creator_id: 1 });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe("UNAUTHORIZED");
  });

  it("rejects tampered or expired tokens", async () => {
    const forged = jwt.sign({ id: idOf(host) }, "wrong-secret");
    const expired = jwt.sign({ id: idOf(host) }, "test-secret", { expiresIn: -10 });
    for (const token of [forged, expired, "garbage"]) {
      const res = await api().post("/api/game").set(auth(token)).send({ game_name: "x" });
      expect(res.status).toBe(401);
    }
  });
});

describe("the acting user comes from the token, not the body", () => {
  it("cannot start someone else's table by sending creator_id", async () => {
    const res = await api()
      .post(`/api/games/${table.id}/start`)
      .set(auth(guest))
      .send({ creator_id: idOf(host) });
    expect(res.status).toBe(403);
  });

  it("cannot read the host's join_key by passing ?user_id", async () => {
    const res = await api()
      .get(`/api/game/${table.id}?user_id=${idOf(host)}`)
      .set(auth(guest));
    expect(res.body).not.toHaveProperty("join_key");
  });

  it("the host still sees the key with their own token", async () => {
    const res = await api().get(`/api/game/${table.id}`).set(auth(host));
    expect(res.body.join_key).toBe("clave123");
  });

  it("cannot change another player's marks", async () => {
    const res = await api()
      .patch(`/api/bingo-cards/${idOf(host)}/${table.id}/marks`)
      .set(auth(guest))
      .send({ marked_numbers: {} });
    expect(res.status).toBe(403);
  });

  it("cannot regenerate or delete another player's card by id", async () => {
    const card = await api().post("/api/generate-card").set(auth(host)).send({ game_id: table.id });
    expect((await api().put(`/api/bingo-cards/${card.body.id}`).set(auth(guest))).status).toBe(403);
    expect((await api().delete(`/api/bingo-card/${card.body.id}`).set(auth(guest))).status).toBe(
      403
    );
  });

  it("only the host can force the next ball", async () => {
    const res = await api().post(`/api/called-number/${table.id}`).set(auth(guest));
    expect(res.status).toBe(403);
  });
});
