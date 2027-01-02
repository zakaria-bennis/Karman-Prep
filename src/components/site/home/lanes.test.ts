import { describe, expect, it } from "vitest";
import { clear, lanes, type Box } from "./lanes";

/** The headline and the button, as they stand on a laptop and on a phone. */
const LAPTOP: Box[] = [
  { left: 72, top: 250, right: 906, bottom: 475 },
  { left: 72, top: 506, right: 379, bottom: 577 },
];
const PHONE: Box[] = [
  { left: 20, top: 120, right: 366, bottom: 284 },
  { left: 20, top: 300, right: 300, bottom: 371 },
];

describe("the birds' lanes", () => {
  it("never cross the words", () => {
    for (const [H, words] of [
      [900, LAPTOP],
      [760, PHONE],
      [300, PHONE],
    ] as const)
      for (const l of lanes(H, [...words]))
        for (const w of words) expect(l.bottom < w.top || l.top > w.bottom).toBe(true);
  });

  it("have room on a laptop over the words and under them, and on a phone under them", () => {
    expect(lanes(900, LAPTOP)).toHaveLength(2);
    expect(lanes(760, PHONE)).toHaveLength(1);
    expect(lanes(760, PHONE)[0].top).toBeGreaterThan(371);
  });

  it("show a bird in the open, and nothing of it on a word", () => {
    expect(clear(1200, 180, 12, LAPTOP)).toBe(1);
    expect(clear(500, 300, 12, LAPTOP)).toBe(0);
    expect(clear(912, 300, 12, LAPTOP)).toBe(0);
    const part = clear(950, 300, 12, LAPTOP);
    expect(part).toBeGreaterThan(0);
    expect(part).toBeLessThan(1);
  });
});
