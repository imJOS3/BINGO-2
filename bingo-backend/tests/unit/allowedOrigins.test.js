import { describe, expect, it } from "vitest";
import {
  DEFAULT_DEV_ORIGINS,
  isOriginAllowed,
  parseAllowedOrigins,
} from "../../utils/allowedOrigins.js";

describe("parseAllowedOrigins", () => {
  it("defaults to the local Vite origins", () => {
    expect(parseAllowedOrigins({})).toEqual(DEFAULT_DEV_ORIGINS);
  });

  it("parses a comma-separated list and strips trailing slashes", () => {
    expect(parseAllowedOrigins({ ALLOWED_ORIGINS: " https://a.app/ , https://b.app,, " })).toEqual([
      "https://a.app",
      "https://b.app",
    ]);
  });

  it("adds the legacy FRONTEND_URL without duplicates", () => {
    expect(
      parseAllowedOrigins({ ALLOWED_ORIGINS: "https://a.app", FRONTEND_URL: "https://a.app/" })
    ).toEqual(["https://a.app"]);
    expect(parseAllowedOrigins({ FRONTEND_URL: "https://b.app" })).toEqual([
      ...DEFAULT_DEV_ORIGINS,
      "https://b.app",
    ]);
  });
});

describe("isOriginAllowed", () => {
  const list = ["https://a.app"];
  it("matches exact origins, tolerating a trailing slash", () => {
    expect(isOriginAllowed("https://a.app/", list)).toBe(true);
    expect(isOriginAllowed("https://evil.app", list)).toBe(false);
    expect(isOriginAllowed("https://a.app.evil.com", list)).toBe(false);
  });
});
