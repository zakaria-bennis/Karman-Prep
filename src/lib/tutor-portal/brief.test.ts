import { describe, expect, it } from "vitest";
import type { ExamResult } from "@/lib/exams/result";
import { PLAN_MAX, addToPlan, examGlance, spread, startPlan, toTeach } from "./brief";
const section = (score: number) => ({
  score,
  low: score - 30,
  high: score + 30,
  right: 30,
  scored: 50,
  route: "harder" as const,
  theta: 0,
  se: 0.3,
  domains: [],
});

const result = (total: number, rw: number, m: number, improvement: number | null) =>
  ({
    version: 1,
    form: 1,
    total,
    low: total - 40,
    high: total + 40,
    reading: section(rw),
    math: section(m),
    previousTotal: null,
    improvement,
    coins: 0,
    predicted: { before: null, after: null },
    reinforce: [
      { skillId: "a", name: "Circles", points: 40, missed: 3, total: 4 },
      { skillId: "b", name: "Boundaries", points: 20, missed: 2, total: 5 },
      { skillId: "c", name: "Ratios", points: 0, missed: 0, total: 3 },
    ],
    pacing: {
      modules: [{ key: "m1", marks: ["pace", "slow", "slow", "blank", "fast"] }],
      slowest: [],
      domains: [{ name: "Advanced Math", slow: 2, total: 6 }],
    },
    minutes: { rw1: 32, rw2: 32, m1: 35, m2: 35 },
    completedAt: "2026-11-28T15:00:00Z",
  }) as unknown as ExamResult;

describe("examGlance", () => {
  const glance = examGlance(
    { at: "2026-11-28T15:00:00Z", result: result(1310, 640, 670, 50) },
    result(1260, 630, 630, null)
  );
  it("shows the total, both sections and what changed since the exam before", () => {
    expect(glance.total).toBe(1310);
    expect(glance.change).toBe(50);
    expect(glance.reading).toEqual({ score: 640, change: 10 });
    expect(glance.math).toEqual({ score: 670, change: 40 });
  });
  it("lists only skills that cost points, most first", () => {
    expect(glance.costly.map((c) => c.name)).toEqual(["Circles", "Boundaries"]);
  });
  it("counts slow questions out of those answered", () => {
    expect(glance.slow.count).toBe(2);
    expect(glance.slow.of).toBe(4);
    expect(glance.slow.domains[0].name).toBe("Advanced Math");
  });
  it("has no change on a first exam", () => {
    const first = examGlance({ at: "x", result: result(1200, 600, 600, null) }, null);
    expect(first.change).toBeNull();
    expect(first.math.change).toBeNull();
  });
});

describe("spread", () => {
  it("sorts totals and finds the middle", () => {
    expect(
      spread([
        { name: "A", total: 1300 },
        { name: "B", total: 1100 },
        { name: "C", total: 1200 },
        { name: "D", total: 1400 },
      ])
    ).toMatchObject({ low: 1100, mid: 1250, high: 1400 });
    expect(spread([])).toBeNull();
  });
});

describe("the plan", () => {
  const focus = [
    { skill: "Circles", why: "Missed 2 of 3" },
    { skill: "Ratios", why: "Cost 30 points on the exam" },
  ];
  it("starts from the brief, or from what the tutor saved", () => {
    expect(startPlan(null, focus).map((p) => p.skill)).toEqual(["Circles", "Ratios"]);
    const mine = [{ skill: "Lines", why: "Mine", covered: false }];
    expect(startPlan(mine, focus)).toEqual(mine);
  });
  it("lines up what is next once everything on it is taught", () => {
    const done = [
      { skill: "Lines", why: "Mine", covered: true },
      { skill: "Circles", why: "Missed 2 of 3", covered: true },
    ];
    const next = startPlan(done, focus);
    expect(toTeach(next).map((p) => p.skill)).toEqual(["Ratios"]);
    // what was taught stays, for the status
    expect(next.filter((p) => p.covered)).toEqual(done);
  });
  it("teaches a taught one again when it is added", () => {
    const plan = [
      { skill: "Lines", why: "Mine", covered: true },
      { skill: "Ratios", why: "x", covered: false },
    ];
    expect(addToPlan(plan, "Lines", "again")).toEqual([
      { skill: "Ratios", why: "x", covered: false },
      { skill: "Lines", why: "again", covered: false },
    ]);
  });
  it("adds once and stops when full", () => {
    const plan = startPlan(null, focus);
    expect(addToPlan(plan, "Circles", "again")).toHaveLength(2);
    let full = plan;
    for (let i = 0; i < 10; i++) full = addToPlan(full, `S${i}`, "x");
    expect(full).toHaveLength(PLAN_MAX);
  });
});
