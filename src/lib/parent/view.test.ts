import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { scoreOf, seatLinkWaiting } from "./view";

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

describe("the predicted score", () => {
  it("predicts only after two exams, as the student's own page does", () => {
    expect(scoreOf(student)).toEqual({ now: 1230, first: 1150 });
    expect(scoreOf({ exams: [{ day: 1, score: 1100 }], now: 0 })).toEqual({
      now: null,
      first: 1100,
    });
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
