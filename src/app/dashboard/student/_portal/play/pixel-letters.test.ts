import { expect, it, vi } from "vitest";
import { verdictOf } from "./ActivityEnd";
import type { EndView } from "./end-view";
import { drawn, squaresOf, TALL } from "./pixel-letters";

vi.mock("server-only", () => ({}));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("@/components/learn/quiz-shell/QuizWorld", () => ({ QuizWorld: () => null }));
vi.mock("../HomeworkBuddy", () => ({ Buddy: () => null }));

const end = (view: object) => view as EndView;
const trial = (t: object) =>
  end({ activity: "trial", trial: { multiplier: 1, next: 1, held: false, timeUp: false, ...t } });
/** Every word an ending can say. */
const WORDS = [
  ...[1, 0.8, 0.6, 0.2].map((share) => verdictOf(end({ activity: "daily" }), share)),
  ...[{ newBest: true }, { run: 12 }, { run: 2 }].map((endless) =>
    verdictOf(end({ activity: "endless", endless }), 0.5)
  ),
  verdictOf(trial({ held: true, next: 0.9 }), 1),
  verdictOf(trial({ held: true }), 1),
  verdictOf(trial({ timeUp: true }), 1),
  verdictOf(trial({}), 1),
  ...[1, 20, 34, 56, 78, 90].map((total) =>
    verdictOf(end({ activity: "review", right: total, total }), 1)
  ),
];

it("has a letter drawn for every word an ending can say", () => {
  expect(new Set(WORDS).size).toBe(WORDS.length);
  for (const word of WORDS) expect([word, [...word].filter((l) => !drawn(l))]).toEqual([word, []]);
});

it("keeps each letter to its own columns, one apart, above the foot of the word", () => {
  const { squares, wide } = squaresOf("Hi");
  // an H of five, a gap, an i of one
  expect(wide).toBe(7);
  expect(squares.filter(([x]) => x === 5)).toEqual([]);
  for (const word of WORDS)
    for (const [x, y] of squaresOf(word).squares) {
      expect(x).toBeLessThan(squaresOf(word).wide);
      expect(y).toBeLessThan(TALL);
    }
});
