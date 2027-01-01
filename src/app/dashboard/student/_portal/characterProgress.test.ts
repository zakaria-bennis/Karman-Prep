// The characters' goals, counted from the student's own work.
import { expect, it } from "vitest";
import { withProgress } from "./characterProgress";
import { CHARACTERS } from "./rewardsData";

type Facts = Parameters<typeof withProgress>[1];
const facts = (scores: number[]) =>
  ({
    skills: { "Reading and Writing": [], Math: [] },
    exams: scores.map((score, day) => ({ score, day })),
    bestStreak: 0,
    lifetimeCoins: 0,
    counts: {},
  }) as unknown as Facts;
const willow = CHARACTERS.find((c) => c.name === "Willow")!;
const done = (scores: number[]) => withProgress(willow, facts(scores)).done;

it("a score raised by 200 once stays reached after a lower exam", () => {
  expect(done([1060, 1260, 1230])).toBe(200);
  expect(done([1060, 1230])).toBe(170);
  expect(done([1060, 1000])).toBe(0);
  expect(done([])).toBe(0);
});
