import { describe, expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { addDayKey } from "@/lib/dates/calendar-days";
import {
  MOST_THINGS,
  DAILY_THINGS,
  PLAN_PACKS,
  buildDay,
  examDue,
  planOpenOnFree,
  type PlanTask,
  type SkillState,
  type StoredDay,
} from "./engine";

const DAY = "2026-12-22"; // a Tuesday
const RW = "rw-main-idea";
const MATH = SKILLS72.find((s) => s.section === "Math")!.id;
const build = (over: Partial<Parameters<typeof buildDay>[0]> = {}) =>
  buildDay({ day: DAY, skills: {}, history: [], satDate: null, ...over });
const task = (skillId: string, since: string, done = false, type: PlanTask["type"] = "set") => ({
  id: `${type}:${skillId}:${since}`,
  type,
  skillId,
  why: "",
  since,
  done,
});
const ids = SKILLS72.map((s) => s.id);

describe("the study plan's day", () => {
  it("starts a new student on two lessons, one in each section", () => {
    const day = build();
    expect(day.map((t) => t.type)).toEqual(["lesson", "lesson"]);
    expect(new Set(day.map((t) => SKILLS72.find((s) => s.id === t.skillId)!.section)).size).toBe(2);
  });

  it("puts what they keep missing first, with the true count", () => {
    const day = build({ skills: { [MATH]: { level: 1, right: 1, total: 4 } } });
    expect(day[0]).toMatchObject({
      skillId: MATH,
      type: "lesson",
      why: "You missed 3 of 4 lately",
    });
  });

  it("does not treat one slip as a weakness", () => {
    const day = build({ skills: { [MATH]: { level: 1, right: 0, total: 1 } } });
    expect(day.map((t) => t.skillId)).not.toContain(MATH);
  });

  it("follows a finished lesson with its set", () => {
    const history = [{ day: "2026-12-21", tasks: [task(RW, "2026-12-21", true, "lesson")] }];
    expect(build({ history })[0]).toMatchObject({ skillId: RW, type: "set" });
  });

  it("gives a third task only to a student who finished yesterday's", () => {
    const yesterday = (done: boolean) => [
      { day: "2026-12-21", tasks: [task(RW, "2026-12-21", true), task(MATH, "2026-12-21", done)] },
    ];
    expect(build({ history: yesterday(true) })).toHaveLength(3);
    // two new, one carried
    expect(build({ history: yesterday(false) })).toHaveLength(3);
    expect(build({ history: yesterday(false) }).filter((t) => t.since === DAY)).toHaveLength(2);
  });

  it("starts afresh after three days away", () => {
    const history = [{ day: "2026-12-19", tasks: [task(RW, "2026-12-19")] }];
    const day = build({ history });
    expect(day).toHaveLength(2);
    expect(day.every((t) => t.since === DAY)).toBe(true);
  });

  it("never passes eight things, however long nothing is done", () => {
    const history: StoredDay[] = [];
    let day = DAY;
    for (let i = 0; i < 30; i++) {
      const tasks = build({ day, history });
      expect(tasks.length + DAILY_THINGS).toBeLessThanOrEqual(MOST_THINGS);
      expect(tasks.some((t) => t.since === day)).toBe(true);
      expect(new Set(tasks.map((t) => t.skillId)).size).toBe(tasks.length);
      history.push({ day, tasks });
      day = addDayKey(day, 1);
    }
  });

  it("leaves out Proficient skills, and has nothing left when all are", () => {
    const all = Object.fromEntries(ids.map((id): [string, SkillState] => [id, { level: 3 }]));
    expect(build({ skills: all })).toEqual([]);
  });

  it("adds nothing in the last two days before the SAT", () => {
    expect(build({ satDate: "2026-12-24" })).toEqual([]);
    expect(build({ satDate: "2026-12-25" })).toHaveLength(2);
    // a date already behind them does not stop the plan
    expect(build({ satDate: "2026-12-05" })).toHaveLength(2);
  });
});

describe("the plan's flashcards", () => {
  /** Days in a row, everything done or nothing done. */
  const run = (count: number, done: boolean, packs: string[] = []) => {
    const history: StoredDay[] = [];
    for (let i = 0, day = DAY; i < count; i++, day = addDayKey(day, 1))
      history.push({ day, tasks: build({ day, history, packs }).map((t) => ({ ...t, done })) });
    return history.map((d) => d.tasks.filter((t) => t.type === "cards" && t.since === d.day));
  };

  it("are the transitions, then vocabulary in turn with prefixes and roots, each pack once", () => {
    expect(PLAN_PACKS.slice(0, 9)).toEqual([
      ...[1, 2, 3, 4, 5].map((n) => `transitions-${n}`),
      "words-1",
      "prefixes-1",
      "words-2",
      "prefixes-2",
    ]);
    expect(new Set(PLAN_PACKS).size).toBe(PLAN_PACKS.length);
  });

  it("come every other day from the second day, the next pack each time", () => {
    expect(run(6, true).map((d) => d[0]?.skillId)).toEqual([
      undefined,
      "transitions-1",
      undefined,
      "transitions-2",
      undefined,
      "transitions-3",
    ]);
    expect(run(2, true, ["transitions-1"])[1][0].skillId).toBe("transitions-2");
  });

  it("take one of the day's places, and never leave a day without a skill", () => {
    const history = [{ day: "2026-12-21", tasks: [task(RW, "2026-12-21", true)] }];
    const day = build({ history });
    expect(day).toHaveLength(3);
    expect(day.filter((t) => t.type === "cards")).toHaveLength(1);
  });

  it("do not pile up on a student who leaves a pack undone", () => {
    const history: StoredDay[] = [];
    for (let i = 0, day = DAY; i < 12; i++, day = addDayKey(day, 1)) {
      const tasks = build({ day, history });
      expect(tasks.filter((t) => t.type === "cards").length).toBeLessThanOrEqual(1);
      expect(tasks.length + DAILY_THINGS).toBeLessThanOrEqual(MOST_THINGS);
      history.push({ day, tasks });
    }
  });
});

describe("the exam that is due", () => {
  const due = (over: Partial<Parameters<typeof examDue>[0]> = {}) =>
    examDue({ today: DAY, startedOn: DAY, taken: [], satDate: null, free: false, ...over });
  it("is the first Saturday two days or more after the plan begins", () => {
    expect(due()).toBe("2026-12-26");
    expect(due({ today: "2026-12-25", startedOn: "2026-12-25" })).toBe("2027-01-02");
  });
  it("moves on a week when its Saturday passes", () => {
    expect(due({ today: "2026-12-27" })).toBe("2027-01-02");
  });
  it("comes every second week", () => {
    expect(due({ today: "2026-12-27", taken: ["2026-12-26"] })).toBe("2027-01-09");
  });
  it("is one only on Free", () => {
    expect(due({ free: true })).toBe("2026-12-26");
    expect(due({ free: true, taken: ["2026-12-20"] })).toBeNull();
  });
  it("stays out of the SAT's own week", () => {
    expect(due({ satDate: "2026-12-29" })).toBeNull();
    expect(due({ satDate: "2027-03-06" })).toBe("2026-12-26");
  });
});

it("opens the first three days of the plan on Free", () => {
  expect(planOpenOnFree(DAY, DAY)).toBe(true);
  expect(planOpenOnFree(DAY, "2026-12-24")).toBe(true);
  expect(planOpenOnFree(DAY, "2026-12-25")).toBe(false);
});
