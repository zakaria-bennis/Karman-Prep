import { describe, expect, it } from "vitest";
import { PAINTINGS, ROUNDS, hanging } from "./collection";
import { hung } from "./paintings";
import { AHEAD, BEHIND } from "./scene";
import { HOME, STOPS, WEEK, WORKS } from "./plan";

describe("the museum's paintings", () => {
  it("hang only where no exhibit and no study's words stand", () => {
    for (let k = 1; k <= WORKS.length; k++) expect(hanging(HOME + k)).toBeNull();
    for (const k of [0, WEEK]) expect(hanging(HOME + k)).toHaveLength(2);
  });

  it("never show the same one twice at a time, on either side of the start", () => {
    for (let from = -STOPS * 4; from < STOPS * 4; from++) {
      const seen = Array.from(
        { length: BEHIND + AHEAD + 1 },
        (_, i) => hanging(from + i) ?? []
      ).flat();
      expect(new Set(seen).size).toBe(seen.length);
      for (const k of seen) expect(PAINTINGS[k]).toBeDefined();
    }
  });

  it("all get their turn, and are back in place after whole rounds", () => {
    expect(Number.isInteger(ROUNDS)).toBe(true);
    const seen = new Set(Array.from({ length: ROUNDS * STOPS }, (_, n) => hanging(n) ?? []).flat());
    expect(seen.size).toBe(PAINTINGS.length);
    for (const n of [0, WEEK, STOPS]) expect(hanging(n + ROUNDS * STOPS)).toEqual(hanging(n));
  });

  it("keep their shape and leave linen on every side", () => {
    for (const { shape } of PAINTINGS) {
      const [w, h] = hung(shape, 1.9, 1.85);
      expect(w / h).toBeCloseTo(shape, 6);
      expect(w).toBeLessThan(1.8);
      expect(h).toBeLessThan(1.75);
    }
  });
});
