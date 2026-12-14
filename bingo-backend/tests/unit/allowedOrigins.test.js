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
    expect(isOriginAllowed("", list)).toBe(false);
    expect(isOriginAllowed(undefined, list)).toBe(false);
  });

  it("supports wildcard entries scoped to a project's Vercel previews", () => {
    const withWildcard = [
      "https://bingo-2.vercel.app",
      "https://bingo-2-*-jos3s-projects.vercel.app",
    ];
    // Branch preview and hash preview of the project are allowed automatically.
    expect(
      isOriginAllowed(
        "https://bingo-2-git-feat-sound-effects-jos3s-projects.vercel.app",
        withWildcard
      )
    ).toBe(true);
    expect(isOriginAllowed("https://bingo-2-abc123-jos3s-projects.vercel.app", withWildcard)).toBe(
      true
    );
    // Production stays allowed.
    expect(isOriginAllowed("https://bingo-2.vercel.app", withWildcard)).toBe(true);
  });

  it("keeps the wildcard from leaking to other projects, teams or hosts", () => {
    const list = ["https://bingo-2-*-jos3s-projects.vercel.app"];
    // Different team slug.
    expect(isOriginAllowed("https://bingo-2-git-x-other-team.vercel.app", list)).toBe(false);
    // Different host entirely.
    expect(isOriginAllowed("https://bingo-2-git-x-jos3s-projects.evil.app", list)).toBe(false);
    // A dot in place of the wildcard must not cross a subdomain boundary.
    expect(isOriginAllowed("https://bingo-2-x.jos3s-projects.vercel.app", list)).toBe(false);
  });
});
