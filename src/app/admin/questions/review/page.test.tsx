// @vitest-environment jsdom
// The kinds of flag add up to Flagged: most imported questions are held with no kind given.
import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin/portal/guard", () => ({ adminPage: async () => undefined }));
vi.mock("./ReviewClient", () => ({ default: () => null }));
vi.mock("@/lib/supabase/queries/quiz/rejected", () => ({
  selectRejectedQuestionCount: async () => 3,
}));
vi.mock("@/lib/supabase/queries/quiz", () => ({
  countBankQuestions: async () => 900,
  countNeedingReview: async (f: { flag_type?: string } = {}) =>
    f.flag_type === "partial_emit" ? 25 : f.flag_type === "skip" ? 2 : 1530,
  selectQuestionsNeedingReview: async () => ({
    rows: [],
    total: 1530,
    page: 1,
    pages: 16,
    from: 0,
  }),
  selectNeedsReviewSourcePdfs: async () => [],
  selectBankQuestions: async () => ({ rows: [], total: 900, page: 1, pages: 9, from: 0 }),
}));
import QuestionReviewPage from "./page";

it("counts every flagged question once among its kinds", async () => {
  const { container } = render(await QuestionReviewPage({ searchParams: Promise.resolve({}) }));
  const said = [...container.querySelectorAll(".wb-stat")].map((s) => [
    s.querySelector(":scope > span")!.textContent,
    Number(s.querySelector("b")!.textContent!.replace(/,/g, "")),
  ]);
  const counts = Object.fromEntries(said) as Record<string, number>;
  expect(counts.Flagged).toBe(1530);
  const { Flagged, "In the bank, in no lesson": bank, ...kinds } = counts;
  expect(bank).toBe(900);
  expect(Object.values(kinds).reduce((a, b) => a + b, 0)).toBe(Flagged);
  expect(kinds["Held at import"]).toBe(1503);
});

it("says what keeps a question from students: not its lesson, but that it is not published", async () => {
  const { container } = render(await QuestionReviewPage({ searchParams: Promise.resolve({}) }));
  expect(container.textContent).not.toMatch(/before students get/);
  expect(container).toHaveTextContent(
    "Students get one in practice once it is published, by its skill, with a lesson or without."
  );
});
