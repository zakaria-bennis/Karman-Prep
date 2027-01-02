import { expect, it, vi } from "vitest";
import type { TaskType } from "@/lib/study-plan/engine";
import { withBegun, workOfTask } from "@/lib/study-plan/work";
import { keyOf, startOf } from "./homeworkStart";
import { minutesOf, stepTo, tasksLeft } from "./nextTask";
import { taskMinutes } from "@/lib/study-plan/minutes";

vi.mock("server-only", () => ({}));

const DAY = "2026-12-23";
const work = (type: TaskType, skillId: string, locked = false) =>
  workOfTask({ id: `${type}:${skillId}`, type, skillId, why: "", since: DAY }, DAY, DAY, locked);
const plan = [
  work("lesson", "rw-main-idea"),
  work("set", "m-percentages"),
  work("cards", "transitions-1"),
];
const names = (over: Partial<Parameters<typeof tasksLeft>[0]> = {}) =>
  tasksLeft({ dailyDone: false, challengeDone: false, work: plan, ...over }).map((t) => t.name);

it("lists what is left in the order Today shows it", () => {
  expect(names()).toEqual(["Challenge", "Daily 10", "Central ideas", "Percentages", "Transitions"]);
  expect(names({ dailyDone: true, challengeDone: true, work: [] })).toEqual([]);
});

it("leaves out what cannot be started: locked, done, or asking for questions Free has used up", () => {
  const done = { ...plan[0], state: "done" as const };
  expect(names({ work: [done, work("set", "m-circles", true)] })).toEqual([
    "Challenge",
    "Daily 10",
  ]);
  expect(names({ out: true })).toEqual(["Challenge", "Central ideas", "Transitions"]);
  // a Daily 10 half done when the plan's questions ran out is still there to finish
  expect(names({ out: true, dailyBegun: true })[1]).toBe("Daily 10");
  // so is a set that a wider plan began, also after the plan's first days on Free
  const begun = { "set:m-percentages": { answered: 3, total: 8, finishes: true as const } };
  expect(names({ out: true, work: withBegun(plan, begun) })).toContain("Percentages");
  const waits = [work("set", "m-percentages", true)];
  expect(names({ out: true, work: withBegun(waits, begun) })).toContain("Percentages");
  const free = { "set:m-percentages": { answered: 3, total: 8 } };
  expect(names({ out: true, work: withBegun(plan, free) })).not.toContain("Percentages");
  // with questions left, one begun is open on Today as it is in the Library, also where the plan waits for Pro
  expect(names({ work: waits })).not.toContain("Percentages");
  expect(names({ work: withBegun(waits, free) })).toContain("Percentages");
  // a class's piece with nowhere to go yet
  const waiting = { ...plan[1], task: undefined, href: null };
  expect(names({ work: [waiting] })).toEqual(["Challenge", "Daily 10"]);
});

it("says about how long, to the nearest five minutes, and nothing when nobody knows", () => {
  const go = vi.fn();
  expect(stepTo({ id: "a", name: "Percentages", minutes: 10.4 }, go)?.minutes).toBe(10);
  expect(stepTo({ id: "a", name: "Challenge", minutes: 4 }, go)?.minutes).toBe(5);
  expect(stepTo({ id: "a", name: "A post", minutes: 0 }, go)).not.toHaveProperty("minutes");
  expect(stepTo(undefined, go)).toBeNull();
});

it("takes only the day's own review for \"Mistakes to fix\", never one exam's mistakes", () => {
  expect(keyOf({ kind: "review" })).toBe("review:log");
  expect(keyOf({ kind: "review", exam: 4 })).toBeNull();
});

it("offers a tutor's mistake set, holds it on Free with no questions left, and lets one half done finish", () => {
  const set = {
    ...plan[1],
    id: "tutor:hw-1",
    task: undefined,
    href: null,
    name: "Mistake set",
    much: "20 questions",
    mistakes: { id: "hw-1" },
  };
  const request = startOf(set, true);
  expect(request).toEqual({ kind: "review", homeworkId: "hw-1" });
  expect(keyOf(request)).toBe("review:hw:hw-1");
  expect(names({ work: [set] })).toContain("Mistake set");
  expect(names({ out: true, work: [set] })).not.toContain("Mistake set");
  const begun = { "review:hw:hw-1": { answered: 4, total: 20, finishes: true as const } };
  // whichever day it is due
  expect(names({ out: true, work: withBegun([{ ...set, from: 2 }], begun) })).toContain(
    "Mistake set"
  );
});

it("starts a Domain quiz and a section's time trial set as homework over the page, and lists them as left", () => {
  const piece = { ...plan[1], task: undefined, href: null, className: "Period 2" };
  const quiz = {
    ...piece,
    opens: { kind: "domain", domainId: "algebra", name: "Algebra quiz", section: "Math" } as const,
  };
  const request = startOf(quiz, true);
  expect(request).toEqual({ kind: "domain", domainId: "algebra", name: "Algebra quiz" });
  expect(keyOf(request)).toBe("domain:algebra");
  expect(names({ work: [quiz] })[0]).toBe("Percentages");
  const set = { skillId: "m-percentages", name: "Percentages", section: "Math" } as const;
  expect(startOf({ ...piece, opens: { kind: "set", ...set } }, true)).toEqual({
    kind: "set",
    skillId: "m-percentages",
    skill: "Percentages",
  });
  expect(startOf({ ...piece, opens: { kind: "trial", section: "Math" } }, true)).toEqual({
    kind: "trial",
    scope: { kind: "section", section: "Math" },
  });
});

it("counts a piece as long as the Library, the plan and the emails do", () => {
  // Today said "About 30 minutes" over a Challenge, a Daily 10 and two lessons that add up to 45
  for (const w of plan) expect(minutesOf(w)).toBe(w.task && taskMinutes(w.task));
  const day = tasksLeft({
    dailyDone: false,
    challengeDone: false,
    work: [work("lesson", "rw-main-idea"), work("set", "m-percentages")],
  });
  expect(day.map((t) => t.minutes)).toEqual([5, 15, 10, 15]);
});

it("a skill a tutor set starts its set, and is known by that set when half done", () => {
  const given = {
    ...plan[1],
    task: undefined,
    href: "/dashboard/student?page=library&skill=m-percentages",
  };
  expect(startOf(given, true)).toMatchObject({ kind: "set", skillId: "m-percentages" });
  expect(keyOf(startOf(given, true))).toBe("set:m-percentages");
  // done, its link leads to what it gave
  expect(startOf({ ...given, state: "done" }, true)).toBeNull();
  expect(startOf({ ...given, href: "/learn/tests" }, true)).toBeNull();
});
