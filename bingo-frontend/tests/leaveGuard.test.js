import { describe, expect, it, vi } from "vitest";
import { confirmBeforeUnload, installLeaveGuard } from "../src/utils/leaveGuard";

const fakeWindow = () => {
  const listeners = new Map();
  return {
    addEventListener: vi.fn((type, fn) => listeners.set(type, fn)),
    removeEventListener: vi.fn((type, fn) => {
      if (listeners.get(type) === fn) listeners.delete(type);
    }),
    listener: (type) => listeners.get(type),
  };
};

describe("confirmBeforeUnload", () => {
  it("asks the browser to show its leave dialog", () => {
    const event = { preventDefault: vi.fn(), returnValue: undefined };
    confirmBeforeUnload(event);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(event.returnValue).toBe("");
  });
});

describe("installLeaveGuard", () => {
  it("listens to beforeunload until the cleanup runs", () => {
    const win = fakeWindow();
    const stop = installLeaveGuard(win);
    expect(win.listener("beforeunload")).toBe(confirmBeforeUnload);

    stop();
    expect(win.removeEventListener).toHaveBeenCalledWith("beforeunload", confirmBeforeUnload);
    expect(win.listener("beforeunload")).toBeUndefined();
  });

  it("does nothing without a window (SSR, tests)", () => {
    expect(() => installLeaveGuard(undefined)()).not.toThrow();
  });
});
