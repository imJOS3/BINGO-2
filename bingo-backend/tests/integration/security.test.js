import { beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { guestToken, setupTestApp } from "../helpers/testApp.js";
import { createApp, createCorsOptions } from "../../app.js";

let api;
let token;

const auth = () => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  ({ api } = await setupTestApp());
  token = await guestToken(api, "Segura");
});

describe("helmet", () => {
  it("sets security headers and hides the framework", async () => {
    const res = await api().get("/api/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["content-security-policy"]).toBeTruthy();
    expect(res.headers).not.toHaveProperty("x-powered-by");
  });

  it("still serves the Swagger UI and its assets under the CSP", async () => {
    const html = await api().get("/api/docs/");
    expect(html.status).toBe(200);
    // No inline <script> blocks that the default CSP would block.
    expect(html.text).not.toMatch(/<script>(?!\s*<\/script>)/);
    const init = await api().get("/api/docs/swagger-ui-init.js");
    expect(init.status).toBe(200);
  });
});

describe("input validation", () => {
  it("returns a consistent error shape", async () => {
    const res = await api().post("/api/register").send({ email: "nope", password: "1" });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_ERROR");
    expect(res.body.message).toBeTypeOf("string");
    expect(res.body.errors.map((e) => e.field).sort()).toEqual(["email", "nickname", "password"]);
  });

  it.each([
    [{ game_name: "" }, "game_name"],
    [{ game_name: "Mesa", game_time: 10 }, "game_time"],
    [{ game_name: "Mesa", game_mode_id: 12 }, "game_mode_id"],
    [{ game_name: "x".repeat(51) }, "game_name"],
    [{ game_name: "Mesa", join_key: "x".repeat(21) }, "join_key"],
    [{ game_name: "Mesa", game_status: "completed" }, "game_status"],
  ])("rejects invalid table payload %j", async (payload, field) => {
    const res = await api().post("/api/game").set(auth()).send(payload);
    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe(field);
  });

  it("accepts game_time and mode sent as strings", async () => {
    const res = await api()
      .post("/api/game")
      .set(auth())
      .send({ game_name: "Mesa", game_time: "5", game_mode_id: "3" });
    expect(res.status).toBe(201);
  });

  it("rejects marks that are not a map of booleans", async () => {
    const id = JSON.parse(Buffer.from(token.split(".")[1], "base64url")).id;
    const res = await api()
      .patch(`/api/bingo-cards/${id}/1/marks`)
      .set(auth())
      .send({ marked_numbers: { "B-1": "yes" } });
    expect(res.status).toBe(400);
  });

  it("rejects oversized JSON bodies", async () => {
    const res = await api()
      .post("/api/auth/guest")
      .send({ nickname: "x".repeat(60 * 1024) });
    expect(res.status).toBe(413);
  });
});

describe("rate limiting", () => {
  const tightApp = () =>
    createApp({
      corsOptions: createCorsOptions([]),
      rateLimits: {
        api: { windowMs: 60000, limit: 1000 },
        auth: { windowMs: 60000, limit: 3 },
        createGame: { windowMs: 60000, limit: 2 },
      },
    });

  it("throttles auth endpoints per IP", async () => {
    const app = tightApp();
    const statuses = [];
    for (let i = 0; i < 4; i++) {
      statuses.push(
        (
          await request(app)
            .post("/api/auth/guest")
            .send({ nickname: `Bot${i}` })
        ).status
      );
    }
    expect(statuses.slice(0, 3).every((s) => s === 201)).toBe(true);
    const blocked = await request(app).post("/api/login").send({ email: "a@b.co", password: "x" });
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe("RATE_LIMITED");
  });

  it("throttles table creation but never the health check", async () => {
    const app = tightApp();
    const create = () => request(app).post("/api/game").set(auth()).send({ game_name: "Spam" });
    expect((await create()).status).toBe(201);
    expect((await create()).status).toBe(201);
    expect((await create()).status).toBe(429);
    for (let i = 0; i < 5; i++) expect((await request(app).get("/api/health")).status).toBe(200);
  });
});
