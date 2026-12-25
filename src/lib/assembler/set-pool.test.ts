import { describe, expect, it } from "vitest";
import { setMove } from "@/lib/play/mastery";
import type { Level72 } from "@/lib/play/types";
import { practiceSetPool } from "./set-pool";

// The smallest skill a student can meet: Transition placement (2026-12-25) opens with 24 practice
// questions on Pro and 16 on the plans that read the practice set.
const thin = (counts: Record<number, number>) =>
  Object.entries(counts).flatMap(([difficulty, n]) =>
    Array.from({ length: n }, (_, i) => ({
      id: `q-${difficulty}-${i}`,
      family: `f-${difficulty}-${i}`,
      difficulty: Number(difficulty),
    }))
  );
const PLANS = {
  "every practice question": thin({ 2: 3, 3: 2, 4: 1, 5: 2, 6: 12, 7: 4 }),
  "the practice set": thin({ 2: 3, 3: 2, 4: 1, 5: 2, 6: 8 }),
};
const SET = 8;

describe("a skill with few questions", () => {
  for (const [name, items] of Object.entries(PLANS))
    it(`never runs out, and its top level can be reached (${name})`, () => {
      const answered = new Set<string>();
      let level: Level72 = 0;
      for (let set = 0; set < 5; set++) {
        const pool = practiceSetPool(items, answered);
        expect(pool.length).toBeGreaterThanOrEqual(SET);
        // never-answered questions first, while there are any
        const fresh = pool.filter((id) => !answered.has(id)).length;
        expect(fresh).toBe(items.length - answered.size);
        const served = [...pool]
          .sort((a, b) => Number(answered.has(a)) - Number(answered.has(b)))
          .slice(0, SET);
        for (const id of served) answered.add(id);
        level = setMove(
          level,
          served.map(() => ({ ok: true })),
          true
        ).to;
      }
      expect(level).toBe(3);
    });
});
