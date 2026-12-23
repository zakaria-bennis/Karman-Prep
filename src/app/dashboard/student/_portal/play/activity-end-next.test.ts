// @vitest-environment jsdom
// What a review's ending says and offers. Every mistake put right is the good end of it: the way on is new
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
