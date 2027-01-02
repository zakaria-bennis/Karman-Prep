import { describe, expect, it } from "vitest";
import { focusOn, forecast, marked, taskDone, workOfTask, type PlanRun } from "./work";
import { sundayOf, type PlanTask, type Student } from "./engine";
import { skillsNow } from "./read";

const TODAY = "2026-12-22";
const run = (over: Partial<PlanRun>): PlanRun => ({
  day: TODAY,
  mode: "set",
  skillId: "rw-main-idea",
  rose: false,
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
  it("marks a task done by a run of its kind on its skill, since it was given", () => {
    expect(taskDone(task(), [run({})])).toBe(true);
    expect(taskDone(task(), [run({ mode: "endless" })])).toBe(false);
    expect(taskDone(task(), [run({ skillId: "rw-key-details" })])).toBe(false);
    expect(taskDone(task(), [run({ day: "2026-12-20" })])).toBe(false);
    // a lesson only by its own mark
    expect(taskDone(task({ type: "lesson" }), [run({ mode: "lesson" })])).toBe(false);
    expect(taskDone(task({ type: "lesson", done: true }), [])).toBe(true);
    // a review of every mistake has no skill of its own
    const review = task({ type: "review", skillId: "mistakes" });
    expect(taskDone(review, [run({ mode: "review", skillId: null, whole: true })])).toBe(true);
    // one mistake fixed after a set, or one exam's, is not the whole review
    expect(taskDone(review, [run({ mode: "review", skillId: null })])).toBe(false);
    expect(taskDone(review, [run({ mode: "review" })])).toBe(false);
  });

  it("does not call yesterday done for work finished today", () => {
    const [yesterday] = marked([{ day: "2026-12-21", tasks: [task()] }], [run({})]);
    expect(yesterday.tasks[0].done).toBe(false);
  });
});

const student: Student = {
  skills: skillsNow({ levels: {}, answers: [], sets: [] }),
  satDate: "2026-12-28",
  size: 2,
  studyDays: [0, 1, 2, 3, 4, 5, 6],
  strong: { "Reading and Writing": false, Math: false },
};

it("keeps a week's focus to the end of its week, and has none in the first week", () => {
  const kept = { week: sundayOf(TODAY), skills: ["m-circles"] };
  expect(focusOn(TODAY, student, [], kept)).toBe(kept);
  expect(focusOn("2026-12-27", student, [], kept)?.week).toBe("2026-12-27");
  const opening = [{ day: TODAY, kind: "practice" as const, skills: [] }];
  expect(focusOn(TODAY, { ...student, opening }, [], kept)).toBeNull();
});

describe("the plan on the page", () => {
  it("draws a task as a piece of work with its reason", () => {
    expect(workOfTask(task(), TODAY, TODAY, false)).toMatchObject({
      name: "Central ideas",
      kind: "rw",
      sort: "skill",
      much: "8 questions",
      state: "todo",
      from: 0,
      task: { type: "set", locked: false },
    });
  });

  it("draws a pack of flashcards, open on Free as the Library's are", () => {
    const pack = task({ type: "cards", skillId: "transitions-7" });
    expect(workOfTask(pack, TODAY, TODAY, true)).toMatchObject({
      name: "Transitions",
      kind: "rw",
      sort: "cards",
      much: "Flashcards",
      task: { type: "cards", locked: false },
    });
    expect(workOfTask(task({ type: "cards", skillId: "back" }), TODAY, TODAY, true)).toMatchObject({
      name: "Cards to see again",
      much: "Flashcards",
    });
    // only its own mark finishes it
    expect(taskDone(pack, [run({ mode: "cards", skillId: "transitions-7" })])).toBe(false);
  });

  it("names a trial of skills together by what they share, and finishes it by that very trial", () => {
    const skills = ["m-circles", "m-lines-and-angles"];
    const trial = task({ type: "trial", skillId: skills[0], skills });
    expect(workOfTask(trial, TODAY, TODAY, false)).toMatchObject({
      name: "Geometry and Trigonometry",
      much: "Time trial",
      task: { skills },
    });
    const done = (ids: string[]) =>
      taskDone(trial, [
        run({ mode: "trial", skillId: null, trial: { skills: ids, multiplier: 1, held: true } }),
      ]);
    expect(done(["m-lines-and-angles", "m-circles"])).toBe(true);
    expect(done(["m-circles"])).toBe(false);
    // handed in with too little answered, then again with enough
    const blank = run({
      mode: "trial",
      skillId: null,
      blank: true,
      trial: { skills, multiplier: 1, held: false },
    });
    expect(taskDone(trial, [blank])).toBe(false);
    expect(taskDone(trial, [blank, { ...blank, blank: undefined }])).toBe(true);
  });

  it("locks work still to do on Free, never what is done", () => {
    expect(workOfTask(task(), TODAY, TODAY, true).task?.locked).toBe(true);
    // a lesson is open to everyone in the Library: Today said Unlock beside it (2027-01-01)
    expect(workOfTask(task({ type: "lesson" }), TODAY, TODAY, true).task?.locked).toBe(false);
    expect(workOfTask(task({ done: true }), TODAY, TODAY, true).task?.locked).toBe(false);
  });

  it("forecasts the days ahead and stops at the SAT", () => {
    const days = [{ day: TODAY, tasks: [task({ since: TODAY })] }];
    const ahead = forecast({ today: TODAY, days, student, focus: null, count: 11 });
    expect(ahead.map((d) => d.day).at(-1)).toBe("2026-12-28");
    expect(ahead.at(-1)!.tasks).toEqual([]);
    // the set given today counts as done, so tomorrow moves on
    expect(ahead[0].tasks.every((t) => t.id.endsWith("2026-12-23"))).toBe(true);
  });
});
