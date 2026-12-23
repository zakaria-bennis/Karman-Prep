// @vitest-environment jsdom
// What each ending leads on to. The day's next task comes first, whatever the result (founder, 2026-12-23:
// after the Daily 10 the Challenge, mistakes or not); a tough set's lesson is the one exception.
// A review's ending: Every mistake put right is the good end of it: the way on is new
// questions, never "Review more" onto an empty review.
import { expect, it, vi } from "vitest";
import { nextFor, verdictOf } from "./ActivityEnd";
import type { EndView } from "./end-view";

vi.mock("server-only", () => ({}));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("@/components/learn/quiz-shell/QuizWorld", () => ({ QuizWorld: () => null }));

const review = (right: number, total: number) =>
  ({ activity: "review", title: "Mistakes", right, total, answers: [] }) as unknown as EndView;
const all = { done: vi.fn(), again: vi.fn(), practice: vi.fn() };
const labels = (view: EndView, actions: Parameters<typeof nextFor>[2]) => {
  const { main, others } = nextFor(view, view.right / view.total, actions);
  return [main, ...others].map((s) => s.label);
};

it("after every mistake is fixed, says so and offers a new set", () => {
  expect(verdictOf(review(5, 5), 1)).toBe("All 5 fixed");
  expect(verdictOf(review(1, 1), 1)).toBe("Fixed");
  expect(labels(review(5, 5), all)).toEqual(["Start a skill set", "Done"]);
  // picked across skills, there is no one skill to go on with
  expect(labels(review(5, 5), { ...all, practice: undefined })).toEqual(["Done"]);
});

it("with some still missed, offers them again", () => {
  expect(verdictOf(review(3, 5), 0.6)).not.toContain("fixed");
  expect(labels(review(3, 5), all)).toEqual(["Done", "Review more"]);
});

const end = (activity: string, right: number, total: number, over: object = {}) =>
  ({ activity, title: "", right, total, answers: [], ...over }) as unknown as EndView;
const next = { name: "Challenge", minutes: 5, go: vi.fn() };
const can = {
  done: vi.fn(),
  again: vi.fn(),
  review: vi.fn(),
  lesson: vi.fn(),
  nextSkill: { name: "Circles", go: vi.fn() },
};

it("after the Daily 10 leads to what is next, with the mistakes one press away", () => {
  const view = end("daily", 6, 10);
  expect(labels(view, { ...can, next })).toEqual(["Next: Challenge", "Review mistakes"]);
  expect(nextFor(view, 0.6, { ...can, next }).main).toMatchObject({
    note: "5 min",
    onClick: next.go,
  });
  expect(labels(end("daily", 10, 10), { ...can, next })).toEqual(["Next: Challenge"]);
  // the day is done: back to the ending's own steps
  expect(labels(view, { ...can, next: null })).toEqual(["Review mistakes", "Done"]);
});

it("after a tough set the lesson comes first, then what is next", () => {
  expect(labels(end("set", 2, 8), { ...can, next })).toEqual([
    "Go to the lesson",
    "Next: Challenge",
    "Try again",
  ]);
  expect(labels(end("set", 5, 8), { ...can, next })[0]).toBe("Next: Challenge");
});

it("after a perfect set with nothing left today, moves on once the skill is Proficient", () => {
  const perfect = (to: number) => end("set", 8, 8, { level: { skill: "Lines", from: to, to } });
  expect(labels(perfect(3), can)).toEqual(["Next: Circles", "Another set"]);
  // below Proficient another set still raises it
  expect(labels(perfect(2), can)).toEqual(["Another set", "Next: Circles"]);
  // never two buttons that say Next
  expect(labels(perfect(3), { ...can, next })).toEqual(["Next: Challenge", "Another set"]);
});

it("the Challenge's ending keeps its Review, right or not", () => {
  expect(labels(end("challenge", 2, 2), { ...can, next: null })).toEqual(["Review", "Done"]);
  expect(labels(end("challenge", 0, 2), { ...can, next })).toEqual(["Next: Challenge", "Review"]);
});
