import { afterEach, describe, expect, it, vi } from "vitest";
import { socketOptions } from "../src/utils/socket";

afterEach(() => vi.unstubAllEnvs());

describe("socketOptions", () => {
  it("uses websocket only against HTTPS (Render has no sticky sessions)", () => {
    vi.stubEnv("VITE_API_URL", "https://api.example.com");
    expect(socketOptions().transports).toEqual(["websocket"]);
  });

  it("allows polling locally", () => {
    vi.stubEnv("VITE_API_URL", "http://localhost:3000");
    expect(socketOptions().transports).toEqual(["polling", "websocket"]);
  });

  it("merges extra options", () => {
    expect(socketOptions({ auth: { token: "t" } }).auth).toEqual({ token: "t" });
  });
});
