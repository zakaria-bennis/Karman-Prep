import { describe, expect, it } from "vitest";
import { SUB_SKILLS } from "@/lib/subskills/taxonomy";
import { SECTIONS, SKILLS } from "@/app/dashboard/student/_portal/skills72";
import {
  BRIDGE,
  bridgedLevel,
  bridgedQuestions,
  levelFromSubs,
  toPortalLevel,
  triedFromSubs,
} from "./skill-bridge";

const names = SECTIONS.flatMap((s) => SKILLS[s].flatMap((d) => d.skills.map((k) => k.name)));
const ids = new Set(SUB_SKILLS.map((s) => s.id));

describe("the bridge from sub-skills to the 72", () => {
  it("covers each of the 72 and nothing else", () => {
    expect(names).toHaveLength(72);
    expect(Object.keys(BRIDGE).sort()).toEqual([...names].sort());
  });

  it("names only sub-skills that exist", () => {
    for (const [name, subs] of Object.entries(BRIDGE)) {
      expect(subs.length, name).toBeGreaterThan(0);
      for (const id of subs) expect(ids.has(id), `${name}: ${id}`).toBe(true);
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
    const [a, b] = BRIDGE["Transitions: addition"];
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
    const tr = BRIDGE["Transitions: addition"];
    expect(bridgedLevel("Transitions: addition", new Map())).toBe(0);
    // one practiced to the top, two untouched: Gold on what was practiced
    expect(bridgedLevel("Transitions: addition", new Map([[tr[0], 4]]))).toBe(3);
    // Conquered and Learning: (3 + 1) / 2 = 2, Silver
    expect(
      bridgedLevel(
        "Transitions: addition",
        new Map([
          [tr[0], 4],
          [tr[1], 2],
        ])
      )
    ).toBe(2);
    // Conquered and New, which has earned nothing yet: (3 + 0) / 2 rounds down to Bronze
    expect(
      bridgedLevel(
        "Transitions: addition",
        new Map([
          [tr[0], 4],
          [tr[1], 1],
        ])
      )
    ).toBe(1);
    // Understanding and Learning: (2 + 1) / 2 rounds down to 1
    expect(
      bridgedLevel("Transitions: addition", {
        [tr[0]]: 3,
        [tr[2]]: 2,
      })
    ).toBe(1);
  });

  it("adds up the questions behind a skill", () => {
    expect(bridgedQuestions("Percentages", () => 10)).toBe(20);
    expect(bridgedQuestions("not a skill", () => 10)).toBe(0);
    // Reading tables and Reading graphs share one sub-skill: half its questions each
    expect(bridgedQuestions("Quantitative evidence: tables", () => 10)).toBe(5);
  });
});
