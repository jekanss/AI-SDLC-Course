import { describe, expect, it } from "vitest";
import { initials } from "./initials";

describe("initials", () => {
  it("are the first letters of the first and last words", () => {
    expect(initials("Ana Ruiz")).toBe("AR");
    expect(initials("Mary Ann van der Berg")).toBe("MB");
    expect(initials("  álvaro   peña ")).toBe("ÁP");
  });

  it("are one letter for a single word, and nothing for no name", () => {
    expect(initials("Cher")).toBe("C");
    expect(initials("")).toBe("");
    expect(initials(null)).toBe("");
  });
});
