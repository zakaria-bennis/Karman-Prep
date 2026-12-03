import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  duration,
  lastSevenWeekdays,
  scoreOf,
  seatLinkWaiting,
  verdictOf,
  weekOf,
  weekStory,
} from "./view";

const log = (days: [number, number, number][]) =>
  days.map(([day, questions, minutes]) => ({
    day,
    questions,
    minutes,
    correct: 0,
    daily10: false,
    exam: 0,
    pace: 0,
    sets: 0,
    fives: 0,
    challenge: false,
  }));

const student = {
  label: "",
  days: 20,
  exams: [
    { day: 2, score: 1150 },
    { day: 16, score: 1230 },
  ],
  now: 1230,
  testIn: null,
  log: log([
    [20, 10, 25],
    [18, 5, 10],
    [16, 98, 134],
    [15, 4, 6],
    [10, 8, 40],
  ]),
};

describe("the week", () => {
  it("counts the last seven days and the seven before", () => {
    expect(weekOf(student)).toEqual({ minutes: 175, days: 4, questions: 117, lastMinutes: 40 });
  });

  it("writes minutes the short way", () => {
    expect([duration(45), duration(60), duration(130)]).toEqual(["45m", "1h", "2h 10m"]);
  });

  it("predicts only after two exams, as the student's own page does", () => {
    expect(scoreOf(student)).toEqual({ now: 1230, change: 80, first: 1150 });
    expect(scoreOf({ exams: [{ day: 1, score: 1100 }], now: 0 })).toEqual({
      now: null,
      change: null,
      first: 1100,
    });
  });

  it("tells the week in three lines", () => {
    expect(weekStory({ firstName: "Maya", student, homework: null })).toEqual([
      "Maya practiced 4 of the last 7 days, 2h 55m in all.",
      "Predicted score 1230, up 80 since the first exam.",
      "117 questions answered this week.",
    ]);
  });

  it("counts homework due, done and late", () => {
    const homework = [
      { id: "a", name: "A", much: "", state: "done" as const, from: -2 },
      { id: "b", name: "B", much: "", state: "missing" as const, from: -1 },
      { id: "c", name: "C", much: "", state: "todo" as const, from: 2 },
    ];
    expect(weekStory({ firstName: "Maya", student, homework })[2]).toBe(
      "1 of 2 homework done, 1 late. 1 more coming."
    );
  });

  it("puts the guarantee first when it needs the parent", () => {
    const promise = { state: "attention" as const, requirements: [], missing: [] };
    expect(verdictOf({ student, promise })).toBe("attention");
    expect(verdictOf({ student, promise: null })).toBe("on-track");
    expect(verdictOf({ student: { ...student, exams: [], log: [] }, promise: null })).toBe("new");
  });
});

describe("lastSevenWeekdays (review: the week strip's day letters)", () => {
  it("names the days as the log counts them, in Central time", () => {
    // Sunday 9 pm in Chicago is already Monday in UTC: today is still Sunday
    expect(lastSevenWeekdays(Date.parse("2026-11-30T03:00:00Z"))).toEqual([1, 2, 3, 4, 5, 6, 0]);
    // Monday noon in Chicago
    expect(lastSevenWeekdays(Date.parse("2026-11-30T18:00:00Z"))).toEqual([2, 3, 4, 5, 6, 0, 1]);
  });
});

describe("seatLinkWaiting (parent walk: two link cards on the waiting screen)", () => {
  it("is true only while a paid seat's own link is still to be used", () => {
    expect(seatLinkWaiting([])).toBe(false);
    expect(seatLinkWaiting([{ path: "/reserve/claim?r=abc" }])).toBe(true);
    expect(seatLinkWaiting([{ path: null }])).toBe(false);
    expect(seatLinkWaiting([{ path: null }, { path: "/reserve/claim?r=abc" }])).toBe(true);
  });
});
