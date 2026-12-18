// A helper's link: 32 random bytes nobody can guess, and only their hash is ever stored.
import { describe, expect, it } from "vitest";
import { TOKEN_PATTERN, hashToken, newToken } from "./token";

describe("invite link secret", () => {
  it("is 43 URL-safe characters, different every time", () => {
    const many = new Set(Array.from({ length: 200 }, newToken));
    expect(many.size).toBe(200);
    for (const t of many) expect(t).toMatch(TOKEN_PATTERN);
  });

  it("is stored as a SHA-256 hash, never as itself", async () => {
    const t = newToken();
    const h = await hashToken(t);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).not.toContain(t);
    expect(await hashToken(t)).toBe(h);
    // change the last character to one it is not: a token that already ends in A would hash the same
    expect(await hashToken(`${t.slice(0, -1)}${t.endsWith("A") ? "B" : "A"}`)).not.toBe(h);
  });

  it("turns away addresses that are not a secret at all", () => {
    for (const guess of ["", "abc", "../../admin", "<script>", "a".repeat(44), "a".repeat(42)])
      expect(TOKEN_PATTERN.test(guess)).toBe(false);
  });
});
