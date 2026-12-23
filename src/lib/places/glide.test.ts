import { describe, expect, it } from "vitest";
import { framing, glide } from "./glide";

describe("the slow travel through a place", () => {
  it("begins on the still picture", () => {
    expect(glide(0)).toEqual({ ahead: 0.5, side: 0, up: 0 });
  });

  it("stays inside the picture and never hurries, for hours", () => {
    for (let t = 0; t < 4 * 3600; t += 0.5) {
      const now = glide(t);
      const next = glide(t + 0.5);
      expect(now.ahead).toBeGreaterThanOrEqual(0);
      expect(now.ahead).toBeLessThanOrEqual(1);
      expect(Math.abs(now.side)).toBeLessThanOrEqual(now.ahead);
      expect(Math.abs(now.up)).toBeLessThanOrEqual(now.ahead);
      for (const k of ["ahead", "side", "up"] as const)
        expect(Math.abs(next[k] - now[k])).toBeLessThan(0.025);
    }
  });

  it("sets off from rest, and has clearly moved within ten seconds", () => {
    expect(glide(0.5).ahead - 0.5).toBeLessThan(0.002);
    expect(glide(10).ahead).toBeGreaterThan(0.6);
  });

  it("always leaves the whole screen inside the picture", () => {
    for (let t = 0; t < 4 * 3600; t += 1) {
      const [x, y, share] = framing(glide(t), 0.965);
      expect(Math.abs(x) + share / 2).toBeLessThan(0.49);
      expect(Math.abs(y) + share / 2).toBeLessThan(0.49);
    }
  });
});
