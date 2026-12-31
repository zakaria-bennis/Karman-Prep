import { describe, expect, it, vi } from "vitest";
import { markKey, onceEach, type Asked } from "./mistakeLogData";
import { byWeekday, examRows } from "./progressBreakdowns";
import type { DayLog, Student } from "./progressData";
import { joined } from "./earlierSittings";
import { isOnSkill } from "@/lib/skills/named-in";

vi.mock("@/lib/portal/sittings-actions", () => ({ actionEarlierSittings: vi.fn() }));

const asked = (id: string, questionId?: string) => ({ id, questionId }) as Asked;

describe("counts that must agree from page to page", () => {
  it("lists a bookmarked question once, however often it was asked", () => {
    const list = onceEach([asked("run2:0", "q1"), asked("run1:0", "q1"), asked("run1:1", "q2")]);
    expect(list.map((q) => q.id)).toEqual(["run2:0", "run1:1"]);
    // a made-up answer has no question id and stands for itself
    expect(markKey(asked("a"))).toBe("a");
  });

  it("names an exam by its own form", () => {
    const student = {
      exams: [
        { day: 3, score: 1200, form: 4 },
        { day: 9, score: 1250 },
      ],
    };
    expect(examRows(student as unknown as Student).map((r) => r.form)).toEqual([4, undefined]);
  });

  it("counts the same days by weekday as the total does", () => {
    const logs = [0, 1, 2].map((day) => ({ day, minutes: 10, questions: 1 }) as DayLog);
    const minutes = (from: number) =>
      byWeekday({ days: 2 } as Student, logs, from, (d) => d).reduce((n, w) => n + w.minutes, 0);
    // from the first day: all of it; from a later one, what came after it
    expect(minutes(0)).toBe(30);
    expect(minutes(1)).toBe(10);
  });

  it("puts sittings in the order they were begun, over a clock change", () => {
    const at = (id: string, began: string, minutes: number) =>
      ({ id, began, day: 5, at: minutes }) as Parameters<typeof joined>[0][number];
    // 1:50 before the clocks go back, then 1:10 after
    const first = at("first", "2027-11-07T06:50:00Z", 110);
    const second = at("second", "2027-11-07T07:10:00Z", 70);
    expect(joined([first], [second]).map((s) => s.id)).toEqual(["second", "first"]);
  });

  it("tells homework on a skill from one on a skill with a longer name", () => {
    const short = "Systems of linear equations";
    const long = "Systems of linear equations word problems";
    expect(isOnSkill(`${long}, level 2`, short)).toBe(false);
    expect(isOnSkill(`${long}, level 2`, long)).toBe(true);
    expect(isOnSkill(short, short)).toBe(true);
  });
});
