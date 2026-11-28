import { describe, expect, it } from "vitest";
import { isWebAddress, withScheme } from "./urls";

describe("web addresses", () => {
  it("takes http and https only", () => {
    expect(isWebAddress("https://acme.com")).toBe(true);
    expect(isWebAddress("http://acme.com/about?x=1")).toBe(true);
    for (const text of [
      "javascript://%0aalert(1)",
      "javascript:alert(1)",
      "file:///C:/secret.txt",
      "data:text/html,hi",
      "https://",
      "https://acme .com",
      "acme.com",
    ]) {
      expect(isWebAddress(text), text).toBe(false);
    }
  });

  it("adds https:// when there's no scheme, and leaves any other scheme for the check to refuse", () => {
    expect(withScheme("acme.com")).toBe("https://acme.com");
    expect(withScheme("acme.com:8080/x")).toBe("https://acme.com:8080/x");
    expect(withScheme("  https://acme.com ")).toBe("https://acme.com");
    expect(withScheme("javascript:alert(1)")).toBe("javascript:alert(1)");
    expect(withScheme("")).toBe("");
  });
});
