import { describe, expect, it } from "vitest";
import type { TaskType } from "@/lib/study-plan/engine";
import { workOfTask } from "@/lib/study-plan/work";
import { firstAhead, weakestFromExam } from "./ahead";
import type { HomeworkDay } from "./homeworkData";

const TODAY = "2026-12-22";
const piece = (type: TaskType, skillId: string, day: string, locked = false) =>
  workOfTask(
    { id: `${type}:${skillId}:${day}`, type, skillId, why: "", since: day },
    day,
    TODAY,
    locked
  );
const day = (from: number, work: HomeworkDay["work"]): HomeworkDay => ({
  date: new Date(2026, 11, 22 + from),
  from,
  work,
});
const on = { out: false, real: true };

describe("what comes up when the day is done", () => {
  it("is tomorrow's first task, by name", () => {
    const days = [
      day(0, [piece("set", "m-percentages", TODAY)]),
      day(1, [
        piece("set", "rw-main-idea", "2026-12-23"),
        piece("lesson", "m-circles", "2026-12-23"),
      ]),
    ];
    expect(firstAhead(days, on)).toMatchObject({
      line: "Tomorrow starts with",
      piece: { name: "Central ideas" },
      much: "8 questions, 10 min",
    });
  });

  it("names the next day that has a task, and skips one already done ahead", () => {
    const done = { ...piece("set", "rw-main-idea", "2026-12-23"), state: "done" as const };
    const days = [
      day(1, [done]),
      day(2, []),
      day(3, [piece("set", "m-percentages", "2026-12-25")]),
    ];
    expect(firstAhead(days, on)).toMatchObject({
      line: "Friday starts with",
      piece: { name: "Percentages" },
    });
  });

  it("never offers what waits behind the trial, nor questions when Free's are used up", () => {
    const locked = [day(1, [piece("set", "m-percentages", "2026-12-23", true)])];
    expect(firstAhead(locked, on)).toBeNull();
    const work = [
      piece("set", "m-percentages", "2026-12-23"),
      piece("cards", "transitions-1", "2026-12-23"),
    ];
    expect(firstAhead([day(1, work)], { ...on, out: true })?.piece.task?.type).toBe("cards");
    expect(firstAhead([day(1, [])], on)).toBeNull();
  });

  it("in a class is the skill that cost the most on the last exam, until it is Gold", () => {
    const cost = [
      { skillId: "m-percentages", name: "Percentages" },
      { skillId: "rw-main-idea", name: "Central ideas" },
    ];
    expect(weakestFromExam(cost, () => 1, [])).toMatchObject({
      line: "Weakest skill on your last exam",
      piece: { name: "Percentages", kind: "math", task: { type: "set", skillId: "m-percentages" } },
    });
    const next = { line: "Also from your last exam", piece: { name: "Central ideas", kind: "rw" } };
    expect(weakestFromExam(cost, () => 1, ["exam:m-percentages"])).toMatchObject(next);
    expect(weakestFromExam(cost, (n) => (n === "Percentages" ? 3 : 0), [])).toMatchObject(next);
    expect(weakestFromExam(cost, () => 4, [])).toBeNull();
    expect(weakestFromExam([], () => 0, [])).toBeNull();
  });
});
