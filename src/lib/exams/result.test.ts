import { describe, expect, it } from "vitest";
import type { EngineItem } from "@/lib/sat-engine/params";
import { EXAM_COINS, buildResult, chooseRoute, examCoins, type GradedAnswer } from "./result";
import type { ModuleKey } from "./plan";

const item = (
  n: number,
  section: "reading" | "math",
  difficulty: number,
  skillId: string
): EngineItem => ({
  id: `q${n}`,
  section,
  domainId: section === "math" ? "algebra" : "info_ideas",
  skillId,
  difficulty,
  format: "multiple-choice",
  family: `q${n}`,
});

function module(
  key: ModuleKey,
  section: "reading" | "math",
  size: number,
  right: number,
  skill = section === "math" ? "ma-skill-linear-functions" : "rw-skill-inferences"
): GradedAnswer[] {
  return Array.from({ length: size }, (_, i) => ({
    module: key,
    item: item(i + key.length * 100, section, 1 + (i % 7), skill),
    correct: i < right,
    trial: i === 5 || i === 9,
    answered: true,
    seconds: 60,
    skill72: section === "math" ? "m-linear-functions" : "rw-main-idea",
  }));
}

describe("exam routing and scoring", () => {
  it("routes a strong Module 1 harder and a weak one easier", () => {
    expect(chooseRoute("reading", module("rw1", "reading", 27, 25))).toBe("harder");
    expect(chooseRoute("reading", module("rw1", "reading", 27, 4))).toBe("easier");
    expect(chooseRoute("math", module("m1", "math", 22, 21))).toBe("harder");
    expect(chooseRoute("math", module("m1", "math", 22, 2))).toBe("easier");
  });

  it("scores 200 to 800 per section, more right scoring higher, trial questions left out", () => {
    const strong = buildResult({
      form: 1,
      answers: [
        ...module("rw1", "reading", 27, 26),
        ...module("rw2", "reading", 27, 25),
        ...module("m1", "math", 22, 21),
        ...module("m2", "math", 22, 20),
      ],
      routes: { reading: "harder", math: "harder" },
      minutes: { rw1: 30, rw2: 31, m1: 33, m2: 34 },
      previousTotal: null,
      others: [],
      completedAt: new Date("2026-11-28T18:00:00Z"),
      now: new Date("2026-11-28T18:00:00Z"),
      norms: new Map(),
    });
    const weak = buildResult({
      form: 1,
      answers: [
        ...module("rw1", "reading", 27, 8),
        ...module("rw2", "reading", 27, 7),
        ...module("m1", "math", 22, 6),
        ...module("m2", "math", 22, 5),
      ],
      routes: { reading: "easier", math: "easier" },
      minutes: { rw1: 30, rw2: 31, m1: 33, m2: 34 },
      previousTotal: null,
      others: [],
      completedAt: new Date("2026-11-28T18:00:00Z"),
      now: new Date("2026-11-28T18:00:00Z"),
      norms: new Map(),
    });
    for (const r of [strong, weak]) {
      expect(r.reading.score).toBeGreaterThanOrEqual(200);
      expect(r.math.score).toBeLessThanOrEqual(800);
      expect(r.total).toBe(r.reading.score + r.math.score);
      expect(r.reading.scored).toBe(50); // 54 asked, 4 trial
      expect(r.math.scored).toBe(40);
      expect(r.total % 10).toBe(0);
    }
    expect(strong.total).toBeGreaterThan(weak.total + 300);
    expect(strong.coins).toBe(EXAM_COINS.first);
  });

  it("pays coins by improvement over the last exam", () => {
    expect(examCoins(1200, null)).toBe(EXAM_COINS.first);
    expect(examCoins(1180, 1200)).toBe(EXAM_COINS.finished);
    expect(examCoins(1250, 1200)).toBe(EXAM_COINS.finished + 50 * EXAM_COINS.perPoint);
    expect(examCoins(1600, 400)).toBe(EXAM_COINS.most);
  });

  it("shows the predicted score once there are two scored exams", () => {
    const base = {
      form: 2,
      answers: [...module("rw1", "reading", 27, 15), ...module("m1", "math", 22, 12)],
      routes: { reading: "easier", math: "easier" } as const,
      minutes: { rw1: 1, rw2: 1, m1: 1, m2: 1 },
      previousTotal: null,
      completedAt: new Date("2026-12-10T18:00:00Z"),
      now: new Date("2026-12-10T18:00:00Z"),
      norms: new Map(),
    };
    const first = { at: "2026-11-01T18:00:00Z", total: 1010 };
    const second = { at: "2026-12-01T18:00:00Z", total: 1090 };
    expect(buildResult({ ...base, others: [] }).predicted).toEqual({ before: null, after: null });
    const one = buildResult({ ...base, others: [first] });
    expect(one.predicted).toEqual({ before: null, after: one.total });
    const two = buildResult({ ...base, others: [second, first] });
    expect(two.predicted).toEqual({ before: 1090, after: two.total });
    // two on one day count once, so there is still none
    const morning = { at: "2026-12-10T15:00:00Z", total: 1200 };
    expect(buildResult({ ...base, others: [morning] }).predicted.after).toBeNull();
  });

  it("lists Reinforce skills by the points their misses cost, and a pacing strip per module", () => {
    const r = buildResult({
      form: 1,
      answers: [...module("rw1", "reading", 27, 20), ...module("m1", "math", 22, 11)],
      routes: { reading: "harder", math: "easier" },
      minutes: { rw1: 1, rw2: 1, m1: 1, m2: 1 },
      previousTotal: null,
      others: [],
      completedAt: new Date(),
      now: new Date(),
      norms: new Map(),
    });
    expect(r.reinforce.map((s) => s.skillId).sort()).toEqual([
      "m-linear-functions",
      "rw-main-idea",
    ]);
    expect(r.reinforce[0].points).toBeGreaterThan(0);
    // every point a student sees is a ten, and together they are what the exam lost
    expect(r.reinforce.every((s) => s.points % 10 === 0)).toBe(true);
    expect(r.reinforce.reduce((n, s) => n + s.points, 0)).toBe(1600 - r.total);
    expect(r.pacing.modules.map((m) => m.key)).toEqual(["rw1", "m1"]);
    expect(r.pacing.modules[0].marks).toHaveLength(27);
  });
});
