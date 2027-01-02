// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogStudentSession } from "@/lib/catalog-practice/student-entry";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { toStudentQuizQuestion } from "@/lib/student-quiz-payload";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { catalogQuestion, catalogSkillId } from "../../../../tests/fixtures/approved-catalog";
import CatalogPractice from "./CatalogPractice";

const mocks = vi.hoisted(() => ({
  start: vi.fn(),
  resume: vi.fn(),
  submit: vi.fn(),
  complete: vi.fn(),
  replace: vi.fn(),
  studentState: vi.fn(),
}));
vi.mock("@/app/learn/catalog-quiz-actions", () => ({
  actionStartCatalogPractice: mocks.start,
  actionResumeCatalogPractice: mocks.resume,
  actionSubmitCatalogPractice: mocks.submit,
  actionCompleteCatalogPractice: mocks.complete,
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/learn/math",
  useRouter: () => ({ replace: mocks.replace, push: vi.fn() }),
}));
vi.mock("@/app/learn/saved-question-actions", () => ({
  actionQuizStudentState: mocks.studentState,
  actionSetBookmark: vi.fn(),
  actionFlagForTutor: vi.fn(),
  actionReportProblem: vi.fn(),
}));
/** The question's words, whose variables are drawn in letters of their own (prose-letters.ts). */
const theQuestion = (_: string, el: Element | null) =>
  el?.textContent === question.question_text &&
  ![...el.children].some((c) => c.textContent === question.question_text);
const choiceA = () => screen.getAllByRole("radio")[0];
const result = () => screen.getByRole("status", { name: "Answer result" });
vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
}));
const id = "00000000-0000-4000-8000-000000000003";
const questionId = "00000000-0000-4000-8000-000000000001";
const skill = CATALOG_SKILLS.find((candidate) => candidate.id === catalogSkillId)!;
const question = toStudentQuizQuestion(
  catalogQuestion(questionId) as unknown as QuizQuestionWithChoices
);
const review = {
  questionId,
  isCorrect: true,
  studentAnswer: "A",
  correct_answer: "A",
  numeric_tolerance: null,
  explanation_text: "Saved explanation only.",
  explanation_per_choice: null,
  desmos_strategy: null,
};
function session(overrides: Partial<CatalogStudentSession> = {}): CatalogStudentSession {
  return {
    id,
    skillId: skill.id,
    assignmentId: null,
    completedAt: null,
    score: null,
    answered: 0,
    total: 1,
    question,
    reviews: [],
    ...overrides,
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/learn/practice/" + skill.id);
  mocks.studentState.mockResolvedValue({ hasTutor: false, saved: {} });
  mocks.start.mockResolvedValue(session());
  mocks.resume.mockResolvedValue(session({ answered: 1, question: null, reviews: [review] }));
  mocks.submit.mockResolvedValue(review);
  mocks.complete.mockResolvedValue(
    session({
      answered: 1,
      question: null,
      reviews: [review],
      score: 100,
      completedAt: "2026-10-08T00:00:00Z",
    })
  );
});
function mount(initialSession: CatalogStudentSession | null = null, props = {}) {
  return render(<CatalogPractice skill={skill} initialSession={initialSession} {...props} />);
}

/** Presses the bar's button once it takes a press: for a moment after a grade it does nothing. */
const goOn = async (name: "Next" | "Finish") => {
  const button = screen.getByRole("button", { name });
  await waitFor(() => expect(button.getAttribute("aria-disabled")).toBeNull());
  fireEvent.click(button);
};

describe("canonical student practice", () => {
  it("allocates only after explicit start and pins the returned owned session in the URL", async () => {
    mount();
    expect(mocks.start).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Start practice" }));
    await screen.findByText(theQuestion);
    expect(mocks.start).toHaveBeenCalledWith({ skillId: skill.id, assignmentId: undefined });
    // in the address bar for a reload, without a server round trip (router.replace re-rendered the page)
    expect(window.location.pathname + window.location.search).toBe(
      `/learn/practice/${skill.id}?session=${id}`
    );
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(screen.queryByText(/Correct answer:/)).toBeNull();
    expect(screen.queryByText("Saved explanation only.")).toBeNull();
  });
  it("does not double-submit; waits for saved feedback, then finishes the actual session", async () => {
    let save!: (value: typeof review) => void;
    mocks.submit.mockReturnValue(
      new Promise((resolve) => {
        save = resolve;
      })
    );
    mount(session());
    fireEvent.click(choiceA());
    const submitButton = screen.getByRole("button", { name: "Submit" });
    fireEvent.click(submitButton);
    fireEvent.click(submitButton);
    expect(mocks.submit).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Saved explanation only.")).toBeNull();
    await act(async () => save(review));
    expect(result().textContent).toContain("Correct");
    // the explanation is never under the answers: it has a page of its own beside or below
    expect(screen.getByText("Saved explanation only.").closest("aside")).toBeTruthy();
    await goOn("Finish");
    await screen.findByText("Practice complete");
    expect(mocks.resume).toHaveBeenCalledWith(id);
    expect(mocks.complete).toHaveBeenCalledWith(id);
    expect(screen.getByText(/This practice only/)).toBeTruthy();
    expect(screen.getByText(/does not establish mastery/)).toBeTruthy();
  });
  it("retains the selected answer on a failed save and accepts the server's original saved response on retry", async () => {
    mocks.submit
      .mockRejectedValueOnce(new Error("internal-db-secret-detail"))
      .mockResolvedValueOnce({ ...review, studentAnswer: "B", isCorrect: false });
    mount(session());
    fireEvent.click(choiceA());
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await screen.findByRole("alert");
    expect(choiceA()).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByText(/internal-db/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(result().textContent).toContain("Not quite"));
    // The server's original saved answer (B) wins over the local pick (A).
    expect(choiceA()).toHaveAttribute("aria-checked", "false");
  });
  it("resumes without allocation and completes a session whose final answer was already saved", async () => {
    mount(session({ answered: 1, question: null, reviews: [review] }));
    expect(screen.getByText("All 1 answers are saved")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "See results" }));
    await screen.findByText("Practice complete");
    expect(mocks.start).not.toHaveBeenCalled();
  });
  it("advances to the server's next question without starting or grading locally", async () => {
    const nextQuestion = {
      ...question,
      id: "00000000-0000-4000-8000-000000000002",
      question_text: "Second reviewed question",
    };
    mocks.resume.mockResolvedValue(
      session({ answered: 1, total: 2, question: nextQuestion, reviews: [review] })
    );
    mount(session({ total: 2 }));
    fireEvent.click(choiceA());
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(result().textContent).toContain("Correct"));
    await goOn("Next");
    await screen.findByText("Second reviewed question");
    expect(screen.queryByText(/Correct answer:/)).toBeNull();
    expect(mocks.complete).not.toHaveBeenCalled();
    expect(mocks.start).not.toHaveBeenCalled();
  });
  it("moves to the next question the answer brought, without asking the server again", async () => {
    const nextQuestion = {
      ...question,
      id: "00000000-0000-4000-8000-000000000002",
      question_text: "Second reviewed question",
    };
    mocks.submit.mockResolvedValue({
      ...review,
      session: session({ answered: 1, total: 2, question: nextQuestion, reviews: [review] }),
    });
    mount(session({ total: 2 }));
    fireEvent.click(choiceA());
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(result().textContent).toContain("Correct"));
    await goOn("Next");
    await screen.findByText("Second reviewed question");
    expect(mocks.resume).not.toHaveBeenCalled();
    expect(mocks.complete).not.toHaveBeenCalled();
  });
  it("finishes straight away when the answer brought a set with nothing left", async () => {
    mocks.submit.mockResolvedValue({
      ...review,
      session: session({ answered: 1, question: null, reviews: [review] }),
    });
    mount(session());
    fireEvent.click(choiceA());
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(result().textContent).toContain("Correct"));
    await goOn("Finish");
    await waitFor(() => expect(mocks.complete).toHaveBeenCalledWith(id));
    expect(mocks.resume).not.toHaveBeenCalled();
  });
  it("keeps saved feedback when completion fails and allows a safe retry", async () => {
    mocks.complete
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce(
        session({ completedAt: "done", question: null, answered: 1, score: 100, reviews: [review] })
      );
    mount(session());
    fireEvent.click(choiceA());
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(result().textContent).toContain("Correct"));
    await goOn("Finish");
    await screen.findByRole("alert");
    expect(result().textContent).toContain("Correct");
    await goOn("Finish");
    await screen.findByText("Practice complete");
    expect(mocks.submit).toHaveBeenCalledTimes(1);
  });
  it("holds changed versions or empty pools and never silently substitutes legacy practice", async () => {
    mocks.start.mockRejectedValue(new Error("No distinct approved questions are available"));
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Start practice" }));
    await screen.findByText(/Reviewed questions are not available/);
    expect(window.location.search).toBe("");
    mocks.start.mockResolvedValue(session({ skillId: "other-skill" }));
    fireEvent.click(screen.getByRole("button", { name: "Start practice" }));
    await screen.findByText(/These questions have changed/);
    expect(screen.queryByText(theQuestion)).toBeNull();
  });
  it("uses the student state that comes with the session instead of asking again", async () => {
    mocks.start.mockResolvedValue({
      ...session(),
      student: { hasTutor: true, saved: { [questionId]: "bookmark" } },
    });
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Start practice" }));
    await screen.findByText(theQuestion);
    expect(mocks.studentState).not.toHaveBeenCalled();
  });
  it("asks for the student state when the session came without it", async () => {
    mount(session());
    await waitFor(() =>
      expect(mocks.studentState).toHaveBeenCalledWith({ questionIds: [questionId] })
    );
  });
  it("passes assignment identity to the existing guarded start action", async () => {
    mount(null, { assignmentId: id });
    fireEvent.click(screen.getByRole("button", { name: "Start practice" }));
    await waitFor(() =>
      expect(mocks.start).toHaveBeenCalledWith({ skillId: skill.id, assignmentId: id })
    );
  });
  it("retries an unavailable URL session without allocating a replacement", async () => {
    mount(null, { resumeSessionId: id, initialError: "Session unavailable" });
    fireEvent.click(screen.getByRole("button", { name: "Retry loading practice" }));
    await screen.findByText("All 1 answers are saved");
    expect(mocks.resume).toHaveBeenCalledWith(id);
    expect(mocks.start).not.toHaveBeenCalled();
  });
});

it("numbers a resumed session by its position, with earlier questions locked", () => {
  mount(session({ answered: 1, total: 11 }));
  expect(screen.getByRole("button", { name: "Question 2 of 11" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Pencil" })).toBeTruthy();
});
