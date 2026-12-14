import request from "supertest";
import db from "../../database/db.js";
import { createApp, createCorsOptions } from "../../app.js";
import { seedGameModes } from "../../database/seedGameModes.js";

/** Fresh in-memory schema + Express app for integration tests. */
export const setupTestApp = async () => {
  if (db.getDialect() !== "sqlite") {
    throw new Error("Integration tests must run against SQLite (DB_DIALECT=sqlite)");
  }
  await db.sync({ force: true });
  await seedGameModes();
  const app = createApp({ corsOptions: createCorsOptions(["http://localhost:5173"]) });
  return { app, api: () => request(app) };
};

export const guestToken = async (api, nickname) => {
  const res = await api().post("/api/auth/guest").send({ nickname });
  return res.body.token;
};
