import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const logout = vi.fn();
vi.mock("../store/authStore", () => ({ default: { getState: () => ({ logout }) } }));

const store = {};
beforeEach(() => {
  vi.stubEnv("VITE_API_URL", "https://api.example.com");
  vi.stubGlobal("localStorage", {
    getItem: (k) => store[k] ?? null,
    setItem: (k, v) => (store[k] = v),
  });
  logout.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

const load = () => import("../src/utils/http");

describe("attachToken", () => {
  it("adds the bearer token to API requests", async () => {
    store.authToken = "jwt";
    const { attachToken } = await load();
    const config = attachToken({ url: "https://api.example.com/api/game", headers: {} });
    expect(config.headers.Authorization).toBe("Bearer jwt");
  });

  it("never sends the token to other hosts", async () => {
    store.authToken = "jwt";
    const { attachToken } = await load();
    const config = attachToken({ url: "https://accounts.google.com/x", headers: {} });
    expect(config.headers.Authorization).toBeUndefined();
  });

  it("does nothing without a session", async () => {
    delete store.authToken;
    const { attachToken } = await load();
    expect(attachToken({ url: "https://api.example.com/api/game" }).headers).toBeUndefined();
  });
});

describe("handleAuthError", () => {
  it("logs out on an UNAUTHORIZED 401 and rethrows", async () => {
    const { handleAuthError } = await load();
    const error = { response: { status: 401, data: { code: "UNAUTHORIZED" } } };
    await expect(handleAuthError(error)).rejects.toBe(error);
    expect(logout).toHaveBeenCalledOnce();
  });

  it("keeps the session on other errors", async () => {
    const { handleAuthError } = await load();
    await expect(handleAuthError({ response: { status: 403 } })).rejects.toBeTruthy();
    expect(logout).not.toHaveBeenCalled();
  });
});

describe("installHttpAuth", () => {
  it("registers request and response interceptors once", async () => {
    const { installHttpAuth } = await load();
    const client = {
      interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
    };
    installHttpAuth(client);
    expect(client.interceptors.request.use).toHaveBeenCalledOnce();
    expect(client.interceptors.response.use).toHaveBeenCalledOnce();
  });
});
