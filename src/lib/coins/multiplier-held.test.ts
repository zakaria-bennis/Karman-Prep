import { describe, expect, it } from "vitest";
import { multiplierPath, type ChallengeDay } from "./multiplier";

// Barley: "Hold the 3x multiplier for 30 days" (founder, 2026-12-26: "yes 3x").
const key = (n: number) => new Date(Date.UTC(2026, 9, 1 + n)).toISOString().slice(0, 10);
const perfect = (from: number, days: number): ChallengeDay[] =>
  Array.from({ length: days }, (_, i) => ({
    day: key(from + i),
    answers: [{ ok: true }, { ok: true }],
  }));

describe("days the multiplier stood at its top", () => {
  it("starts with the day it gets there", () => {
    expect(multiplierPath(perfect(0, 9), key(8))).toMatchObject({ now: 2.8, held: 0 });
    expect(multiplierPath(perfect(0, 10), key(9))).toMatchObject({ now: 3, held: 1 });
    expect(multiplierPath(perfect(0, 39), key(38)).held).toBe(30);
  });

  it("starts again after a missed day, and keeps the best stretch", () => {
    const days = [...perfect(0, 14), ...perfect(15, 11)];
    expect(multiplierPath(days, key(25))).toMatchObject({ now: 3, held: 5 });
  });

  it("goes on through a day a Streak saver kept", () => {
    const days = [...perfect(0, 14), ...perfect(15, 3)];
    expect(multiplierPath(days, key(17), [key(14)]).held).toBe(9);
  });
});
