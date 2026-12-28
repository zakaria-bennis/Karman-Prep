// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { toStudentQuizQuestion } from "@/lib/student-quiz-payload";
import type { CatalogPreviewPage } from "@/lib/catalog-practice/preview";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { catalogQuestion, catalogSkillId } from "../../../../tests/fixtures/approved-catalog";
import CatalogPractice from "./CatalogPractice";

const actions = vi.hoisted(() => ({
  start: vi.fn(),
  resume: vi.fn(),
  submit: vi.fn(),
  complete: vi.fn(),
}));
const preview = vi.hoisted(() => vi.fn());
vi.mock("@/app/learn/catalog-quiz-actions", () => ({
  actionStartCatalogPractice: actions.start,
  actionResumeCatalogPractice: actions.resume,
  actionSubmitCatalogPractice: actions.submit,
  actionCompleteCatalogPractice: actions.complete,
}));
vi.mock("@/app/learn/catalog-actions", () => ({ actionCatalogPracticePreview: preview }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/learn/math",
  useRouter: () => ({ refresh: vi.fn() }),
}));
const skill = CATALOG_SKILLS.find((candidate) => candidate.id === catalogSkillId)!;
const questions = ["a", "b", "c", "d", "e"].map((id) =>
  toStudentQuizQuestion({
    ...catalogQuestion(id),
    question_text: `Prompt ${id}`,
  } as unknown as QuizQuestionWithChoices)
);
afterEach(() => {
  for (const action of Object.values(actions)) expect(action).not.toHaveBeenCalled();
  vi.clearAllMocks();
});
function slice(shipped: number[], total = shipped.length): Promise<CatalogPreviewPage> {
  return Promise.resolve({ questions: shipped.map((n) => questions[n]), total, from: 0 });
}
async function expectCurrent(index: number) {
  expect(await screen.findByText(questions[index].question_text)).toBeInTheDocument();
}
async function show(page: Promise<CatalogPreviewPage>) {
  return act(async () =>
    render(<CatalogPractice skill={skill} initialSession={null} preview={page} />)
  );
}
it("shows Start before the streamed preview arrives", async () => {
  let arrive!: (page: CatalogPreviewPage) => void;
  const later = new Promise<CatalogPreviewPage>((resolve) => (arrive = resolve));
  await show(later);
  expect(screen.getByRole("button", { name: "Start practice" })).toBeEnabled();
  expect(screen.getByText("Loading questions…")).toBeInTheDocument();
  await act(async () => arrive({ questions: [questions[0]], total: 1, from: 0 }));
  await expectCurrent(0);
  expect(screen.getByText("1 reviewed question available")).toBeInTheDocument();
});
it("updates the displayed preview in both directions", async () => {
  await show(slice([0, 1]));
  await expectCurrent(0);
  fireEvent.click(screen.getByRole("button", { name: "Next preview" }));
  await expectCurrent(1);
  fireEvent.click(screen.getByRole("button", { name: "Previous preview" }));
  await expectCurrent(0);
  expect(preview).not.toHaveBeenCalled();
});
it("keeps the displayed preview when a refreshed pool shrinks, reorders or empties", async () => {
  const view = await show(slice([0, 1]));
  fireEvent.click(await screen.findByRole("button", { name: "Next preview" }));
  const again = (page: Promise<CatalogPreviewPage>) =>
    act(async () =>
      view.rerender(<CatalogPractice skill={skill} initialSession={null} preview={page} />)
    );
  await again(slice([0]));
  await expectCurrent(0);
  await again(Promise.resolve({ questions: [questions[1], questions[0]], total: 2, from: 0 }));
  await expectCurrent(0);
  fireEvent.click(screen.getByRole("button", { name: "Previous preview" }));
  await expectCurrent(1);
  await again(slice([]));
  expect(screen.getByRole("button", { name: "Start practice" })).toBeDisabled();
});
it("ships the first few and fetches the rest once, as the student browses to them", async () => {
  preview.mockResolvedValue({ questions: [questions[3], questions[4]], total: 5, from: 3 });
  await show(slice([0, 1, 2], 5));
  expect(await screen.findByText("5 reviewed questions available")).toBeInTheDocument();
  expect(preview).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Next preview" }));
  await expectCurrent(1);
  // on the last question it has, the next ones are fetched before Next is pressed
  fireEvent.click(screen.getByRole("button", { name: "Next preview" }));
  await expectCurrent(2);
  expect(preview).toHaveBeenCalledExactlyOnceWith({ skillId: skill.id }, 3);
  fireEvent.click(screen.getByRole("button", { name: "Next preview" }));
  await expectCurrent(3);
  fireEvent.click(screen.getByRole("button", { name: "Next preview" }));
  await expectCurrent(4);
  expect(screen.getByRole("button", { name: "Next preview" })).toBeDisabled();
  expect(preview).toHaveBeenCalledOnce();
});
it("ends at the last preview that is open, with the skill's whole count", async () => {
  await show(Promise.resolve({ questions: questions.slice(0, 3), total: 5, from: 0, open: 3 }));
  expect(await screen.findByText("5 reviewed questions available")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Next preview" }));
  fireEvent.click(screen.getByRole("button", { name: "Next preview" }));
  await expectCurrent(2);
  expect(screen.getByRole("button", { name: "Next preview" })).toBeDisabled();
  expect(preview).not.toHaveBeenCalled();
});
it("says so when a later preview cannot be fetched", async () => {
  preview.mockRejectedValue(new Error("private-database-detail"));
  await show(slice([0], 2));
  await expectCurrent(0);
  fireEvent.click(screen.getByRole("button", { name: "Next preview" }));
  expect(await screen.findByText("This preview could not be loaded.")).toBeInTheDocument();
  expect(screen.queryByText(/private-database-detail/)).toBeNull();
  expect(preview).toHaveBeenCalledOnce();
});
it("shows the reason when the pool could not be read, with Start off for an empty pool", async () => {
  await show(
    Promise.resolve({ questions: [], total: 0, from: 0, error: "Reviewed questions are gone." })
  );
  expect(await screen.findByText("Reviewed questions are gone.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Start practice" })).toBeDisabled();
});
