import { describe, expect, it } from "vitest";
import { mle } from "@/lib/sat-engine/irt";
import { paramsOf, type EngineItem } from "@/lib/sat-engine/params";
import { clampScale, rawScale, roundToTen } from "@/lib/sat-engine/scale";
import { buildPacing, expectedSeconds, markOf, median } from "./pacing";
import { inTens, missCosts, reinforceSkills, type ScoredAnswer } from "./reinforce";

const item = (n: number, difficulty: number): EngineItem => ({
  id: `q${n}`,
  section: "math",
  domainId: "algebra",
  skillId: "ma-skill-linear-functions",
  difficulty,
  format: "multiple-choice",
  family: `q${n}`,
});

const answers = (pattern: string, skills: string[]): ScoredAnswer[] =>
  [...pattern].map((c, i) => ({
    section: "math",
    item: item(i, 1 + (i % 7)),
    correct: c === "1",
    trial: false,
    skill72: skills[i % skills.length],
  }));

const score = (list: ScoredAnswer[]) =>
  clampScale(
    rawScale("math", mle(list.map((a) => ({ item: paramsOf(a.item), correct: a.correct }))).theta)
  );

describe("Reinforce", () => {
  it("costs nothing for right answers and something for each miss", () => {
    const list = answers("1101101110011101101101", ["m-linear-functions"]);
    const costs = missCosts(list);
    list.forEach((a, i) =>
      a.correct ? expect(costs[i]).toBe(0) : expect(costs[i]).toBeGreaterThan(0)
    );
  });

  it("puts the skill whose misses cost the most first", () => {
    // Every miss is in the first skill; the second has one.
    const list = answers("0101010101010101011111", ["m-circles", "m-percentages"]);
    list[1].correct = false;
    const skills = reinforceSkills(list, { reading: 800, math: roundToTen(score(list)) });
    expect(skills[0].skillId).toBe("m-circles");
    expect(skills[0].name).toBe("Circles and radians");
  });
});

describe("Reinforce points add up", () => {
  const sum = (xs: number[]) => xs.reduce((n, x) => n + x, 0);

  it("adds up to the gap when the score was brought down after the easier module", () => {
    const list = answers("1101101110011101101101", [
      "m-circles",
      "m-percentages",
      "m-linear-functions",
    ]);
    const given = roundToTen(score(list)) - 30;
    const skills = reinforceSkills(list, { reading: 800, math: given });
    expect(sum(skills.map((s) => s.points))).toBe(800 - given);
    expect(skills.map((s) => s.skillId)).toEqual(
      reinforceSkills(list, { reading: 800, math: given + 30 }).map((s) => s.skillId)
    );
  });

  it("charges a section's misses exactly its gap to 800, at any score", () => {
    for (const pattern of [
      "0000000000000000000000", // a blank section
      "0000100000000001000000",
      "1101101110011101101101",
      "1111111111111111111101",
    ]) {
      const list = answers(pattern, ["m-circles", "m-percentages", "m-linear-functions"]);
      expect(Math.abs(sum(missCosts(list)) - (800 - score(list)))).toBeLessThan(3);
    }
  });

  it("on a blank section, charges a skill with more misses more", () => {
    // every answer wrong: m-circles has 12 of the 24 misses, the other three skills 4 each
    const list = answers("000000000000000000000000", [
      "m-circles",
      "m-percentages",
      "m-circles",
      "m-linear-functions",
      "m-circles",
      "m-triangles",
    ]);
    const skills = reinforceSkills(list, { reading: 800, math: roundToTen(score(list)) });
    expect(skills[0].skillId).toBe("m-circles");
    expect(skills[0].points).toBeGreaterThan(skills[1].points * 2);
    expect(sum(skills.map((s) => s.points))).toBe(600);
  });

  it("gives the same numbers every time", () => {
    const list = answers("0000100000000001000000", ["m-circles", "m-percentages"]);
    expect(missCosts(list)).toEqual(missCosts(list));
  });
});

describe("points move in tens, as on the SAT", () => {
  const sum = (xs: number[]) => xs.reduce((n, x) => n + x, 0);
  const skill = (skillId: string, points: number, exact?: number) => ({
    skillId,
    name: skillId,
    points,
    exact,
    missed: 1,
    total: 3,
  });

  it("gives every skill a multiple of ten, and a section's skills its exact gap to 800", () => {
    const ids = [
      "m-circles",
      "m-percentages",
      "m-linear-functions",
      "m-triangles",
      "m-circle-equations",
    ];
    // hundreds of different sections, from nearly blank to nearly perfect
    for (let seed = 1; seed <= 150; seed++) {
      let x = seed;
      const pattern = Array.from({ length: 22 }, () => {
        x = (x * 1103515245 + 12345) % 2147483648;
        return (x / 2147483648) * 150 < seed ? "1" : "0";
      }).join("");
      const list = answers(pattern, ids);
      const math = roundToTen(score(list));
      const skills = reinforceSkills(list, { reading: 800, math });
      expect(skills.every((s) => s.points % 10 === 0 && s.points >= 0)).toBe(true);
      if (skills.length) expect(sum(skills.map((s) => s.points)), pattern).toBe(800 - math);
      // every skill has its ten when there are enough to go round
      if (800 - math >= skills.length * 10) expect(skills.every((s) => s.points >= 10)).toBe(true);
      // a costlier skill never shows fewer points
      const exact = skills.map((s) => s.exact ?? 0);
      expect(exact).toEqual([...exact].sort((a, b) => b - a));
    }
  });

  it("deals out an older result's points, each section on its own", () => {
    const old = [
      skill("m-circles", 48),
      skill("rw-main-idea", 33),
      skill("m-percentages", 21),
      skill("m-triangles", 11),
    ];
    const now = inTens(old, { reading: 770, math: 720 });
    expect(now.map((s) => [s.skillId, s.points])).toEqual([
      ["m-circles", 50],
      ["rw-main-idea", 30],
      ["m-percentages", 20],
      ["m-triangles", 10],
    ]);
    expect(inTens(now, { reading: 770, math: 720 })).toEqual(now);
  });

  it("shows no points only when fewer tens were lost than skills missed, and leaves out misses with no skill", () => {
    const near = inTens([skill("m-circles", 0, 7), skill("m-circle-equations", 0, 3)], {
      reading: 800,
      math: 790,
    });
    expect(near.map((s) => s.points)).toEqual([10, 0]);
    const enough = inTens([skill("m-circles", 0, 27), skill("m-circle-equations", 0, 3)], {
      reading: 800,
      math: 770,
    });
    expect(enough.map((s) => s.points)).toEqual([20, 10]);
    const part = inTens([skill("m-circles", 0, 40)], { reading: 800, math: 700 });
    expect(part[0].points).toBe(40);
  });
});

describe("pacing", () => {
  it("expects more time for harder questions and uses a learned median when there is one", () => {
    expect(expectedSeconds("m-circles", 7, new Map())).toBeGreaterThan(
      expectedSeconds("m-circles", 1, new Map())
    );
    expect(expectedSeconds("m-circles", 4, new Map([["m-circles|medium", 61]]))).toBe(61);
  });

  it("does not call a quick student slow because others clicked through", () => {
    const seed = expectedSeconds("m-circles", 4, new Map());
    const rushed = new Map([["m-circles|medium", 3]]);
    expect(expectedSeconds("m-circles", 4, rushed)).toBe(Math.round(seed / 2));
    expect(markOf(15, expectedSeconds("m-circles", 4, rushed), true)).toBe("fast");
    const left = new Map([["m-circles|medium", 3600]]);
    expect(expectedSeconds("m-circles", 4, left)).toBe(seed * 2);
  });

  it("marks too fast, on pace, too slow and blank, and names the slowest three", () => {
    expect(markOf(10, 100, true)).toBe("fast");
    expect(markOf(100, 100, true)).toBe("pace");
    expect(markOf(200, 100, true)).toBe("slow");
    expect(markOf(0, 100, false)).toBe("blank");
    const p = buildPacing(
      [30, 400, 90, 500, 300, 600].map((seconds) => ({
        module: "m1",
        skill72: "m-circles",
        difficulty: 4,
        seconds,
        answered: true,
      })),
      new Map()
    );
    expect(p.modules[0].marks).toEqual(["fast", "slow", "pace", "slow", "slow", "slow"]);
    expect(p.slowest.map((s) => s.number)).toEqual([6, 4, 2]);
    expect(median([5, 1, 3])).toBe(3);
  });
});
