import { beforeAll, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import User from "../../model/Users.js";
import { setupTestApp } from "../helpers/testApp.js";

let api;

beforeAll(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  ({ api } = await setupTestApp());
});

describe("GET /api/health", () => {
  it("answers without a database round-trip", async () => {
    const res = await api().get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.headers["cache-control"]).toBe("no-store");
  });
});

describe("POST /api/register and /api/login", () => {
  const account = { email: "ana@example.com", password: "secret123", nickname: "Ana" };

  it("registers a local account and returns a JWT", async () => {
    const res = await api().post("/api/register").send(account);
    expect(res.status).toBe(201);
    const payload = jwt.verify(res.body.token, "test-secret");
    expect(payload).toMatchObject({ nickname: "Ana", isGuest: false, provider: "local" });
  });

  it("stores a bcrypt hash, never the plain password", async () => {
    const user = await User.findOne({ where: { email: account.email } });
    expect(user.password).not.toBe(account.password);
    expect(user.password).toMatch(/^\$2[aby]\$/);
  });

  it("rejects duplicate accounts", async () => {
    const res = await api().post("/api/register").send(account);
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.body).not.toHaveProperty("token");
  });

  it.each([
    [{ ...account, email: "no-at-sign" }],
    [{ ...account, email: "b@example.com", password: "123" }],
    [{ ...account, email: "c@example.com", nickname: "A" }],
    [{}],
  ])("rejects invalid registration payloads", async (body) => {
    const res = await api().post("/api/register").send(body);
    expect(res.status).toBe(400);
  });

  it("logs in with the right password", async () => {
    const res = await api()
      .post("/api/login")
      .send({ email: account.email, password: account.password });
    expect(res.status).toBe(200);
    expect(jwt.verify(res.body.token, "test-secret").nickname).toBe("Ana");
  });

  it("rejects a wrong password without leaking details", async () => {
    const res = await api().post("/api/login").send({ email: account.email, password: "nope!!" });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.body).not.toHaveProperty("token");
    expect(JSON.stringify(res.body)).not.toMatch(/\$2[aby]\$/);
  });
});

describe("POST /api/auth/guest", () => {
  it("creates a guest with a 12 h token", async () => {
    const res = await api().post("/api/auth/guest").send({ nickname: "Invitada" });
    expect(res.status).toBe(201);
    const payload = jwt.verify(res.body.token, "test-secret");
    expect(payload).toMatchObject({ nickname: "Invitada", isGuest: true });
    expect(payload.exp - payload.iat).toBe(12 * 3600);
  });

  it("keeps guest nicknames unique", async () => {
    const res = await api().post("/api/auth/guest").send({ nickname: "Invitada" });
    expect(jwt.decode(res.body.token).nickname).not.toBe("Invitada");
  });

  it("rejects nicknames outside 2–20 characters", async () => {
    expect((await api().post("/api/auth/guest").send({ nickname: "x" })).status).toBe(400);
    expect(
      (
        await api()
          .post("/api/auth/guest")
          .send({ nickname: "x".repeat(21) })
      ).status
    ).toBe(400);
  });
});
