// A skill's level comes from its own answers (2026-12-28): a skill never opened once read Gold on the
// answers of the skill it shares an older sub-skill with. Invented answers only.
import { describe, expect, it } from "vitest";
import { BRIDGE } from "@/lib/portal/skill-bridge";
import { ENDED_SKILLS } from "./ids72";
import { level72, tried72 } from "./level72";
import { ownLevels, type OwnedAnswer } from "./own-levels";

const NOW = Date.parse("2026-12-28T18:00:00Z");
const DATA = BRIDGE["rw-reading-tables"][0];
const answers = (skill72: string | null, marks: string, subSkillId = DATA): OwnedAnswer[] =>
  [...marks].map((mark, i) => ({
    subSkillId,
    skill72,
    correct: mark === "1",
    at: NOW - (marks.length - i) * 60_000,
  }));
const GOLD = "1".repeat(12);
const read = (all: OwnedAnswer[], id: string, stored = new Map<string, 0 | 1 | 2 | 3 | 4>()) => {
  const subs = ownLevels(all, stored, NOW)(id);
  return { level: level72(id, new Map(), subs), tried: tried72(id, new Map(), subs) };
};

describe("a skill's level comes from its own answers", () => {
  it("leaves the neighbor that shares its sub-skill at Not started", () => {
    const all = answers("rw-reading-tables", GOLD);
    expect(read(all, "rw-reading-tables")).toEqual({ level: 3, tried: true });
    expect(read(all, "rw-reading-graphs")).toEqual({ level: 0, tried: false });
    // so for a skill cut out of an older one
    const quadratics = answers("m-solving-quadratics", GOLD, BRIDGE["m-how-many-quadratic"][0]);
    expect(read(quadratics, "m-how-many-quadratic").tried).toBe(false);
  });

  it("is not pulled down by the neighbor's misses either", () => {
    const all = [...answers("rw-reading-tables", "111"), ...answers("rw-reading-graphs", "0")];
    expect(read(all, "rw-reading-tables").level).toBe(1);
    expect(read(all, "rw-reading-graphs")).toEqual({ level: 0, tried: true });
  });

  it("loses no level when the question's skill is not on file: it counts where it counted", () => {
    const all = answers(null, GOLD);
    expect(read(all, "rw-reading-tables").level).toBe(3);
    expect(read(all, "rw-reading-graphs").level).toBe(3);
  });

  it("keeps the answers of a skill that ended, under the one that carries on for it", () => {
    for (const [old, into] of Object.entries(ENDED_SKILLS))
      expect(read(answers(old, GOLD, BRIDGE[into][0]), into).level, old).toBe(3);
  });

  it("counts its own answers in a sub-skill it does not read, when it has no others", () => {
    const all = answers(
      "m-percentages",
      GOLD,
      "ma-skill-ratios-rates-proportional-relationships-and-units"
    );
    expect(read(all, "m-percentages").level).toBe(3);
  });

  it("keeps a level the older quizzes saved, unless its answers were all a neighbor's", () => {
    const stored = new Map([[DATA, 4 as const]]);
    expect(read([], "rw-reading-graphs", stored).level).toBe(3);
    expect(read(answers("rw-reading-graphs", "1"), "rw-reading-graphs", stored).level).toBe(3);
    expect(read(answers("rw-reading-tables", "1"), "rw-reading-graphs", stored).tried).toBe(false);
  });
});
