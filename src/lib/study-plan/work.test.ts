import { describe, expect, it } from "vitest";
import { forecast, marked, skillStates, taskDone, workOfTask, type PlanRun } from "./work";
import type { PlanTask } from "./engine";

const TODAY = "2026-12-22";
const run = (over: Partial<PlanRun>): PlanRun => ({
  day: TODAY,
  mode: "set",
  skillId: "rw-main-idea",
  answers: [],
  tested: [],
  ...over,
});
const task = (over: Partial<PlanTask> = {}): PlanTask => ({
  id: "set:rw-main-idea:2026-12-21",
  type: "set",
  skillId: "rw-main-idea",
  why: "New skill",
  since: "2026-12-21",
  ...over,
});

describe("what the plan reads of a student's work", () => {
  it("counts a skill's newest answers, from sets and the level check", () => {
    const states = skillStates({ "Central ideas": 1 }, [
      run({ day: "2026-12-01", tested: [{ id: "rw-main-idea", right: 0, total: 8 }] }),
      run({ answers: Array.from({ length: 8 }, () => ({ skill: "Central ideas", ok: true })) }),
    ]);
    expect(states["rw-main-idea"]).toEqual({ level: 1, right: 8, total: 8 });
  });

  it("marks a task done by a run of its kind on its skill, since it was given", () => {
    expect(taskDone(task(), [run({})])).toBe(true);
    expect(taskDone(task(), [run({ mode: "endless" })])).toBe(false);
    expect(taskDone(task(), [run({ skillId: "rw-key-details" })])).toBe(false);
    expect(taskDone(task(), [run({ day: "2026-12-20" })])).toBe(false);
    // a lesson only by its own mark
    expect(taskDone(task({ type: "lesson" }), [run({ mode: "lesson" })])).toBe(false);
    expect(taskDone(task({ type: "lesson", done: true }), [])).toBe(true);
  });

  it("does not call yesterday done for work finished today", () => {
    const [yesterday] = marked([{ day: "2026-12-21", tasks: [task()] }], [run({})]);
    expect(yesterday.tasks[0].done).toBe(false);
  });
});

describe("the plan on the page", () => {
  it("draws a task as a piece of work with its reason", () => {
    expect(workOfTask(task(), TODAY, TODAY, false)).toMatchObject({
      name: "Central ideas",
      kind: "rw",
      sort: "skill",
      much: "8 questions. New skill.",
      state: "todo",
      from: 0,
      task: { type: "set", locked: false },
    });
  });

  it("draws a pack of flashcards, open on Free as the Library's are", () => {
    const pack = task({ type: "cards", skillId: "transitions-5" });
    expect(workOfTask(pack, TODAY, TODAY, true)).toMatchObject({
      name: "Transitions",
      kind: "rw",
      sort: "cards",
      much: "15 cards. Pack 5 of 5.",
      task: { type: "cards", locked: false },
    });
    // only its own mark finishes it
    expect(taskDone(pack, [run({ mode: "cards", skillId: "transitions-5" })])).toBe(false);
  });

  it("locks work still to do on Free, never what is done", () => {
    expect(workOfTask(task(), TODAY, TODAY, true).task?.locked).toBe(true);
    expect(workOfTask(task({ done: true }), TODAY, TODAY, true).task?.locked).toBe(false);
  });

  it("forecasts the days ahead and stops at the SAT", () => {
    const days = [{ day: TODAY, tasks: [task({ since: TODAY })] }];
    const ahead = forecast({ today: TODAY, days, skills: {}, satDate: "2026-12-28", count: 11 });
    expect(ahead.map((d) => d.day).at(-1)).toBe("2026-12-28");
    expect(ahead.at(-1)!.tasks).toEqual([]);
    // the set given today counts as done, so tomorrow moves on
    expect(ahead[0].tasks.every((t) => t.id.endsWith("2026-12-23"))).toBe(true);
  });
});
