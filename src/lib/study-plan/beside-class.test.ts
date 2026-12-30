import { describe, expect, it } from "vitest";
import { classExamWaits, classMinutes, fitBeside } from "./beside-class";
import type { PlanTask } from "./engine";
import { taskMinutes } from "./minutes";

const TODAY = "2027-01-12";
const item = (over: object = {}) => ({
  source: "school" as const,
  state: "open" as const,
  dueOn: "2027-01-14",
  completedAt: null,
  size: { questions: 8 },
  classWork: { id: "a", skillId: "m-percentages" },
  ...over,
});
const task = (type: PlanTask["type"], skillId: string, done = false): PlanTask => ({
  id: `${type}:${skillId}`,
  type,
  skillId,
  why: "",
  since: TODAY,
  done,
});

describe("the minutes a class's homework takes", () => {
  it("counts today what is on today's list, and on another day what is due then", () => {
    const of = classMinutes([item(), item({ dueOn: "2027-01-10" })], TODAY);
    expect(of(TODAY)).toBe(30);
    expect(of("2027-01-14")).toBe(15);
    expect(of("2027-01-13")).toBe(0);
  });
  it("still counts what was done today, not what was done before or closed", () => {
    const done = (completedAt: string) => item({ state: "done", completedAt });
    expect(classMinutes([done("2027-01-12T18:00:00Z")], TODAY)(TODAY)).toBe(15);
    expect(classMinutes([done("2027-01-11T18:00:00Z")], TODAY)(TODAY)).toBe(0);
    expect(classMinutes([item({ dueOn: "2027-01-01" })], TODAY)(TODAY)).toBe(0);
  });
  it("counts an exam only on its day, and nothing a tutor set", () => {
    const exam = item({ size: { questions: 98 }, classWork: undefined });
    expect(classMinutes([exam], TODAY)(TODAY)).toBe(0);
    expect(classMinutes([exam], TODAY)("2027-01-14")).toBeGreaterThan(120);
    expect(classMinutes([item({ source: "tutor" })], TODAY)(TODAY)).toBe(0);
    expect(classExamWaits([exam], TODAY)).toBe(true);
    expect(classExamWaits([item(), { ...exam, state: "done" }], TODAY)).toBe(false);
  });
});

describe("the plan beside it", () => {
  const tasks = [
    task("lesson", "m-percentages"),
    task("set", "m-linear-functions"),
    task("cards", "transitions-1"),
  ];
  it("is as it was on a day without homework", () => {
    expect(fitBeside(tasks, 1, 0)).toEqual(tasks);
  });
  it("shrinks by the homework's minutes, and more homework never leaves more", () => {
    const left = (taken: number) => fitBeside(tasks, 3, taken).map((t) => t.type);
    expect(left(15)).toEqual(["lesson", "set", "cards"]);
    expect(left(30)).toEqual(["lesson", "cards"]);
    expect(left(45)).toEqual([]);
    for (const taken of [15, 30, 45, 60]) {
      const minutes = fitBeside(tasks, 3, taken).reduce((n, t) => n + taskMinutes(t), 0);
      expect(minutes + Math.min(taken, 45)).toBeLessThanOrEqual(45);
    }
  });
  it("keeps what is done, counts it, and gives the same answer twice", () => {
    const some = [task("lesson", "m-percentages", true), ...tasks.slice(1)];
    const once = fitBeside(some, 2, 15);
    expect(once.map((t) => t.type)).toEqual(["lesson", "cards"]);
    expect(fitBeside(once, 2, 15)).toEqual(once);
  });
});
