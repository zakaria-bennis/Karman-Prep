import { describe, expect, it } from "vitest";
import {
  countSince,
  DAY_MS,
  hashInviteToken,
  INVITE_TOKEN_PATTERN,
  newInviteToken,
} from "./invite-core";

describe("the token", () => {
  it("is 32 random bytes in base64url, 43 characters", () => {
    const token = newInviteToken();
    expect(token).toHaveLength(43);
    expect(INVITE_TOKEN_PATTERN.test(token)).toBe(true);
  });

  it("never repeats across many draws", () => {
    const seen = new Set(Array.from({ length: 2000 }, () => newInviteToken()));
    expect(seen.size).toBe(2000);
  });

  it("refuses a short random source rather than make a weak link", () => {
    expect(() => newInviteToken(() => new Uint8Array(8))).toThrow();
  });

  it("turns away short, long and odd tokens", () => {
    const good = newInviteToken();
    for (const bad of [good.slice(1), `${good}A`, `${good.slice(1)}=`, `${good.slice(1)}/`, ""])
      expect(INVITE_TOKEN_PATTERN.test(bad)).toBe(false);
  });

  it("is stored as a SHA-256 hash that cannot be used as a link", async () => {
    const token = newInviteToken();
    const hash = await hashInviteToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashInviteToken(token)).toBe(hash);
    expect(hash).not.toContain(token);
    expect(INVITE_TOKEN_PATTERN.test(hash)).toBe(false);
    expect(await hashInviteToken(newInviteToken())).not.toBe(hash);
  });

  it("matches the known SHA-256 of a fixed string", async () => {
    expect(await hashInviteToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
  });
});

describe("countSince", () => {
  it("counts only what falls inside the window", () => {
    const now = new Date("2026-11-28T12:00:00.000Z");
    const at = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();
    expect(countSince([at(1), at(23), at(25), at(48)], DAY_MS, now)).toBe(2);
    expect(countSince([], DAY_MS, now)).toBe(0);
  });
});
