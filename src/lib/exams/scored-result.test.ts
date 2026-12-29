import { beforeEach, describe, expect, it, vi } from "vitest";

const told = vi.hoisted(() => ({ messages: [] as unknown[] }));
vi.mock("@sentry/nextjs", () => ({
  captureMessage: (...args: unknown[]) => told.messages.push(args),
}));

import { skill72 } from "@/lib/skills/ids72";
import type { ExamResult } from "./result";
import { forgetTold, scoredResult } from "./scored-result";

const section = { score: 600, right: 30, scored: 50 };
const full = { total: 1200, reading: section, math: section } as unknown as ExamResult;
const at = (form: number, when = "2026-11-27T15:00:00Z") => ({ form, at: when, where: "test" });

describe("scoredResult", () => {
  beforeEach(() => {
    told.messages.length = 0;
    forgetTold();
  });

  it("keeps a result with a total and both sections", () => {
    expect(scoredResult(full, at(1))).toBe(full);
    expect(told.messages).toEqual([]);
  });

  it("names the skills to reinforce as the site does today, and adds up two that became one, in tens", () => {
    const skill = (skillId: string, points: number) => ({
      skillId,
      name: "Its old name",
      points,
      missed: 1,
      total: 2,
    });
    const old = {
      ...full,
      reinforce: [skill("m-percentages", 25), skill("m-circles", 20), skill("m-radians", 10)],
    } as unknown as ExamResult;
    expect(scoredResult(old, at(1))?.reinforce).toEqual([
      {
        skillId: "m-circles",
        name: skill72("m-circles")!.name,
        points: 30,
        exact: 30,
        missed: 2,
        total: 4,
      },
      { ...skill("m-percentages", 30), name: skill72("m-percentages")!.name, exact: 25 },
    ]);
  });

  it("is null, telling nothing, for a sitting with no result yet", () => {
    expect(scoredResult(null, at(1))).toBeNull();
    expect(told.messages).toEqual([]);
  });

  it("is null for a missing section or a section number, told once per sitting", () => {
    const noMath = { ...full, math: undefined } as unknown as ExamResult;
    const badRight = { ...full, reading: { ...section, right: null } } as unknown as ExamResult;
    expect(scoredResult(noMath, at(99))).toBeNull();
    expect(scoredResult(noMath, at(99))).toBeNull();
    expect(scoredResult(badRight, at(2))).toBeNull();
    expect(told.messages).toHaveLength(2);
  });

  it("is null with math only (no reading section)", () => {
    const mathOnly = { total: 1200, math: section } as unknown as ExamResult;
    expect(scoredResult(mathOnly, at(4))).toBeNull();
  });

  it("is null with the total missing", () => {
    const noTotal = { reading: section, math: section } as unknown as ExamResult;
    expect(scoredResult(noTotal, at(5))).toBeNull();
  });

  it("is null when the section numbers are strings", () => {
    const strings = { score: "600", right: "30", scored: "50" };
    const asText = { total: 1200, reading: strings, math: strings } as unknown as ExamResult;
    expect(scoredResult(asText, at(6))).toBeNull();
    expect(told.messages).toHaveLength(1);
  });

  it("is null for a total that is not a number", () => {
    const noTotal = { ...full, total: "1200" } as unknown as ExamResult;
    expect(scoredResult(noTotal, at(3))).toBeNull();
  });
});

it("shows an older result's points in tens, as the SAT moves", () => {
  const skill = (skillId: string, points: number) => ({
    skillId,
    name: skillId,
    points,
    missed: 1,
    total: 2,
  });
  const old = {
    ...full,
    total: 1530,
    reading: { ...section, score: 770 },
    math: { ...section, score: 760 },
    reinforce: [skill("rw-main-idea", 28), skill("m-circles", 27), skill("m-percentages", 14)],
  } as unknown as ExamResult;
  expect(scoredResult(old, at(1))?.reinforce.map((s) => s.points)).toEqual([30, 30, 10]);
});
