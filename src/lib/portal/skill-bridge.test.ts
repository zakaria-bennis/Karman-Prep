import { describe, expect, it } from "vitest";
import { SUB_SKILLS } from "@/lib/subskills/taxonomy";
import { SKILLS72 } from "@/lib/skills/ids72";
import {
  BRIDGE,
  bridgedLevel,
  bridgedQuestions,
  levelFromSubs,
  toPortalLevel,
  triedFromSubs,
} from "./skill-bridge";

const ids = new Set(SUB_SKILLS.map((s) => s.id));

describe("the bridge from sub-skills to the skills", () => {
  it("covers each skill and nothing else", () => {
    expect(Object.keys(BRIDGE).sort()).toEqual(SKILLS72.map((s) => s.id).sort());
  });

  it("names only sub-skills that exist", () => {
    for (const [skill, subs] of Object.entries(BRIDGE)) {
      expect(subs.length, skill).toBeGreaterThan(0);
      for (const id of subs) expect(ids.has(id), `${skill}: ${id}`).toBe(true);
    }
  });

  it("leaves no sub-skill out", () => {
    const used = new Set(Object.values(BRIDGE).flat());
    expect([...ids].filter((id) => !used.has(id))).toEqual([]);
  });

  it("says the stored five in the portal's levels", () => {
    expect([0, 1, 2, 3, 4].map((l) => toPortalLevel(l as 0 | 1 | 2 | 3 | 4))).toEqual([
      0, 0, 1, 2, 3,
    ]);
  });

  it("Bronze is earned with 3 right in a row, and not before (founder, 2026-12-25)", () => {
    const [a, b] = BRIDGE["rw-transitions-adding-on"];
    // answered, but no 3 in a row in any corner of it: tried, and nothing earned
    expect(levelFromSubs([a, b], new Map([[a, 1]]))).toBe(0);
    expect(triedFromSubs([a, b], new Map([[a, 1]]))).toBe(true);
    expect(triedFromSubs([a, b], new Map())).toBe(false);
    // 3 in a row in one corner is Bronze, whatever was tried in the others
    expect(
      levelFromSubs(
        [a, b],
        new Map([
          [a, 2],
          [b, 1],
        ])
      )
    ).toBe(1);
  });

  it("averages the practiced sub-skills, rounding down", () => {
    const tr = BRIDGE["rw-transitions-adding-on"];
    expect(bridgedLevel("rw-transitions-adding-on", new Map())).toBe(0);
    // one practiced to the top, two untouched: Gold on what was practiced
    expect(bridgedLevel("rw-transitions-adding-on", new Map([[tr[0], 4]]))).toBe(3);
    // Conquered and Learning: (3 + 1) / 2 = 2, Silver
    expect(
      bridgedLevel(
        "rw-transitions-adding-on",
        new Map([
          [tr[0], 4],
          [tr[1], 2],
        ])
      )
    ).toBe(2);
    // Conquered and New, which has earned nothing yet: (3 + 0) / 2 rounds down to Bronze
    expect(
      bridgedLevel(
        "rw-transitions-adding-on",
        new Map([
          [tr[0], 4],
          [tr[1], 1],
        ])
      )
    ).toBe(1);
    // Understanding and Learning: (2 + 1) / 2 rounds down to 1
    expect(
      bridgedLevel("rw-transitions-adding-on", {
        [tr[0]]: 3,
        [tr[2]]: 2,
      })
    ).toBe(1);
  });

  it("adds up the questions behind a skill", () => {
    expect(bridgedQuestions("m-percentages", () => 10)).toBe(20);
    expect(bridgedQuestions("not a skill", () => 10)).toBe(0);
    // the two table and graph skills share one sub-skill: half its questions each
    expect(bridgedQuestions("rw-reading-tables", () => 10)).toBe(5);
  });
});
