import { describe, expect, it } from "vitest";
import { Blink } from "./blink";

const DT = 1 / 60;

/** Steps until his eyes shut. */
function shut(b: Blink) {
  for (let i = 0; i < 600; i++) if (b.step(DT, 0)) return;
  throw new Error("he never blinked");
}

describe("Karman's blink over the lake", () => {
  it("happens now and then, and is short", () => {
    const b = new Blink();
    const seen = Array.from({ length: 3600 }, () => b.step(DT, 0));
    const part = seen.filter(Boolean).length / seen.length;
    expect(part).toBeGreaterThan(0.01);
    expect(part).toBeLessThan(0.1);
  });

  it("pressed mid-blink, his eyes open at once and stay open", () => {
    const b = new Blink();
    shut(b);
    const after = Array.from({ length: 90 }, (_, i) => b.step(DT, (i + 1) / 90));
    expect(after.slice(9)).not.toContain(true);
  });

  it("pressed just before a blink, he does not begin it", () => {
    const b = new Blink();
    for (let t = 0; t < 2.2; t += DT) expect(b.step(DT, 0)).toBe(false);
    for (let i = 0; i < 90; i++) expect(b.step(DT, (i + 1) / 90)).toBe(false);
  });

  it("let go again, he looks a while before he blinks", () => {
    const b = new Blink();
    shut(b);
    b.rest();
    for (let t = 0; t < 1.4; t += DT) expect(b.step(DT, 0)).toBe(false);
    shut(b);
  });
});
