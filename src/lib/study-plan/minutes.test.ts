// The times a student is told are the times the work takes: worked out from how many questions each piece
// holds, so a bigger set or a longer trial cannot keep an old time.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CHALLENGE_MINUTES,
  DAILY_MINUTES,
  EXAM_MINUTES,
  QUESTIONS,
  REVIEW_MINUTES,
  taskMinutes,
} from "./minutes";
import { SET_SIZE } from "@/lib/play/mastery";
import { BREAK_SECONDS, MODULE_INFO } from "@/lib/exams/plan";

const MATH = "m-circles";
const READING = "rw-main-idea";

describe("minutes", () => {
  it("holds the sizes the quizzes really have", () => {
    const runs = readFileSync("src/lib/play/server/play-runs.ts", "utf8");
    expect(QUESTIONS.set).toBe(SET_SIZE);
    expect(runs).toContain(`const REVIEW_SIZE = ${QUESTIONS.review};`);
  });

  it("gives a set the SAT's time for its questions, and a little for the explanations", () => {
    expect(taskMinutes({ type: "set", skillId: READING })).toBe(10);
    expect(taskMinutes({ type: "set", skillId: MATH })).toBe(15);
    expect(taskMinutes({ type: "lesson", skillId: MATH })).toBe(10);
    expect(taskMinutes({ type: "cards", skillId: "transitions-1" })).toBe(5);
    expect([DAILY_MINUTES, REVIEW_MINUTES, CHALLENGE_MINUTES]).toEqual([15, 15, 5]);
  });

  it("gives a time trial its fifteen to eighteen questions", () => {
    expect(taskMinutes({ type: "trial", skillId: READING })).toBe(20);
    expect(taskMinutes({ type: "trial", skillId: MATH })).toBe(25);
    expect(taskMinutes({ type: "trial", skillId: MATH, skills: [MATH, "a", "b"] })).toBe(30);
  });

  it("counts the exam with its break", () => {
    const seconds = Object.values(MODULE_INFO).reduce((n, m) => n + m.minutes * 60, BREAK_SECONDS);
    expect(Math.round(seconds / 300) * 5).toBe(EXAM_MINUTES);
  });
});
