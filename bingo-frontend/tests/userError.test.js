import { describe, expect, it } from "vitest";
import { toUserMessage } from "../src/utils/userError";

describe("toUserMessage", () => {
  it("maps network failures to a connection message", () => {
    expect(toUserMessage({ code: "ERR_NETWORK" })).toMatch(/conexión/);
    expect(toUserMessage(new Error("Failed to fetch"))).toMatch(/conexión/);
  });

  it("never forwards server error text", () => {
    const error = { response: { status: 500 }, message: "SequelizeDatabaseError: boom" };
    expect(toUserMessage(error)).not.toMatch(/Sequelize/);
  });

  it("explains forbidden actions", () => {
    expect(toUserMessage({ response: { status: 403 } })).toMatch(/permiso/);
  });

  it("uses the fallback otherwise", () => {
    expect(toUserMessage(null, "fallback")).toBe("fallback");
    expect(toUserMessage({ response: { status: 400 } }, "fallback")).toBe("fallback");
  });
});
