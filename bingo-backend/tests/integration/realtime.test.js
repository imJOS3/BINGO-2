import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import http from "http";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import { io as connect } from "socket.io-client";
import { guestToken, setupTestApp } from "../helpers/testApp.js";
import { registerSocketHandlers } from "../../realtime.js";
import { setIO } from "../../socket.js";
import { presenceMap } from "../../services/presence.js";

let api;
let server;
let ioServer;
let url;
let host;
let guest;
let gameId;
const clients = [];

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const idOf = (token) => jwt.decode(token).id;

const client = (token) =>
  new Promise((resolve) => {
    const socket = connect(url, { transports: ["websocket"], auth: { token } });
    clients.push(socket);
    socket.on("connect", () => resolve(socket));
  });

const nextEvent = (socket, event, match = () => true) =>
  new Promise((resolve) => {
    const handler = (payload) => {
      if (!match(payload)) return;
      socket.off(event, handler);
      resolve(payload);
    };
    socket.on(event, handler);
  });

beforeAll(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  ({ api } = await setupTestApp());
  host = await guestToken(api, "Anfitrion");
  guest = await guestToken(api, "Jugadora");
  const res = await api().post("/api/game").set(auth(host)).send({ game_name: "Chat" });
  gameId = res.body.id;

  server = http.createServer();
  ioServer = new Server(server);
  setIO(ioServer);
  registerSocketHandlers(ioServer);
  await new Promise((resolve) => server.listen(0, resolve));
  url = `http://localhost:${server.address().port}`;
});

afterAll(async () => {
  clients.forEach((socket) => socket.disconnect());
  setIO(null);
  // io.close() disconnects every socket and closes the HTTP server.
  await new Promise((resolve) => ioServer.close(resolve));
});

describe("socket identity", () => {
  it("chat sender, nickname and host badge come from the token, not the payload", async () => {
    const hostSocket = await client(host);
    const guestSocket = await client(guest);
    hostSocket.emit("joinGameChat", gameId);
    guestSocket.emit("joinGameChat", gameId);
    await nextEvent(guestSocket, "chatHistory");

    const received = nextEvent(hostSocket, "chatMessage", (m) => m.message === "hola");
    guestSocket.emit("chatMessage", {
      gameId,
      message: "  hola  ",
      userId: idOf(host),
      nickname: "Anfitrion",
      isHost: true,
    });
    const msg = await received;
    expect(msg).toMatchObject({ message: "hola", userId: idOf(guest), isHost: false });
    expect(msg.nickname).toBe(jwt.decode(guest).nickname);

    const fromHost = nextEvent(guestSocket, "chatMessage", (m) => m.message === "bienvenida");
    hostSocket.emit("chatMessage", { gameId, message: "bienvenida" });
    expect((await fromHost).isHost).toBe(true);
  });

  it("anonymous sockets cannot chat or announce presence", async () => {
    const watcher = await client(host);
    watcher.emit("joinGameChat", gameId);
    await nextEvent(watcher, "chatHistory");

    const anon = await client(undefined);
    const spy = vi.fn();
    watcher.on("chatMessage", spy);
    anon.emit("chatMessage", { gameId, message: "spam", userId: idOf(host) });
    anon.emit("presenceJoin", { gameId, userId: 999 });
    await new Promise((resolve) => setTimeout(resolve, 150));

    expect(spy).not.toHaveBeenCalled();
    expect(presenceMap(gameId)["999"]).toBeUndefined();
  });

  it("presence uses the token's user id", async () => {
    const socket = await client(guest);
    socket.emit("presenceJoin", { gameId, userId: 12345 });
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(presenceMap(gameId)[String(idOf(guest))]).toBe("online");
    expect(presenceMap(gameId)["12345"]).toBeUndefined();
  });
});
