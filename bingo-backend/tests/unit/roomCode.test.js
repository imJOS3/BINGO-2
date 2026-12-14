import { describe, expect, it } from "vitest";
import {
  ROOM_CODE_LENGTH,
  generateRoomCode,
  isRoomCodeShape,
  normalizeRoomCode,
} from "../../utils/roomCode.js";

describe("roomCode", () => {
  it("generates 6-char codes without ambiguous characters (0, O, 1, I)", () => {
    for (let i = 0; i < 500; i++) {
      const code = generateRoomCode();
      expect(code).toHaveLength(ROOM_CODE_LENGTH);
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    }
  });

  it("normalizes user input to uppercase alphanumerics", () => {
    expect(normalizeRoomCode("  ab-c 12x ")).toBe("ABC12X");
    expect(normalizeRoomCode(null)).toBe("");
    expect(normalizeRoomCode(undefined)).toBe("");
  });

  it("recognizes code-shaped input after normalization", () => {
    expect(isRoomCodeShape("abc-12x")).toBe(true);
    expect(isRoomCodeShape("ABC12")).toBe(false);
    expect(isRoomCodeShape("Mesa de los viernes")).toBe(false);
  });
});
