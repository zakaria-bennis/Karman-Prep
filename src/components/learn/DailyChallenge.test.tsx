// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import DailyChallenge from "./DailyChallenge";
import type { StudentQuizQuestion } from "@/types/quiz";
import { challengeDayKey } from "@/lib/daily-challenge/selection";
import { loadFigureEngine } from "@/components/learn/figures/engine-loader";

// The figure engine loads lazily; loaded first, every figure renders synchronously.
await loadFigureEngine();

const action = vi.hoisted(() => vi.fn());
vi.mock("@/app/learn/daily-challenge-actions", () => ({ actionReviewDailyAnswer: action }));
vi.mock("@/app/learn/saved-question-actions", () => ({
  actionQuizStudentState: vi.fn(async () => ({ hasTutor: false, saved: {} })),
  actionSetBookmark: vi.fn(),
  actionFlagForTutor: vi.fn(),
  actionReportProblem: vi.fn(),
}));

const question = {
  id: "00000000-0000-4000-8000-000000000001",
  subject: "math",
  topic_cluster: "Advanced Math",
  difficulty_level: 5,
  answer_format: "multiple_choice",
  question_text: "Reviewed question fixture",
  passage_intro: null,
  passage: null,
  passage_a: null,
  passage_b: null,
  figure_kind: null,
  figure_table_data: null,
  figure_chart_data: null,
  figure_geometry_data: null,
  image_url: null,
  image_alt: null,
  answer_choices: [
    {
      id: "choice-a",
      question_id: "00000000-0000-4000-8000-000000000001",
      letter: "A",
      choice_text: "209",
      choice_table_data: null,
    },
    {
      id: "choice-b",
      question_id: "00000000-0000-4000-8000-000000000001",
      letter: "B",
      choice_text: "201",
      choice_table_data: null,
    },
  ],
} as StudentQuizQuestion;

describe("DailyChallenge", () => {
  it("shows both reviewed-content empty states without a substitute question", () => {
    render(<DailyChallenge math={{ state: "empty" }} reading={{ state: "empty" }} />);
    expect(screen.getByText("No reviewed Math question is available for today.")).toBeTruthy();
    expect(
      screen.getByText("No reviewed Reading & Writing question is available for today.")
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Answer the/ })).toBeNull();
  });

  it("reveals the reviewed answer only after checking a selected response", async () => {
    action.mockResolvedValue({
      correct_answer: "A",
      numeric_tolerance: null,
      explanation_text: "Reviewed explanation",
      explanation_per_choice: null,
      desmos_strategy: null,
      isCorrect: false,
      studentAnswer: "B",
    });
    render(
      <DailyChallenge
        math={{ state: "ready", value: { day: "2026-10-08", subject: "math", question } }}
        reading={{ state: "empty" }}
      />
    );
    expect(screen.queryByText("Reviewed explanation")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Answer the Math challenge" }));
    const submit = screen.getByRole("button", { name: "Submit" });
    expect(submit).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getAllByRole("radio")[1]);
    fireEvent.click(submit);
    await waitFor(() =>
      expect(screen.getByRole("status", { name: "Answer result" }).textContent).toContain(
        "Not quite"
      )
    );
    // the explanation is never under the answers: it has a page of its own beside or below
    const page = (await screen.findByText("Reviewed explanation")).closest("aside");
    expect(page).toBeTruthy();
    expect(within(page as HTMLElement).queryByRole("radio")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(await screen.findByText("Not quite. The answer is A.")).toBeTruthy();
    expect(action).toHaveBeenCalledWith({
      subject: "math",
      day: "2026-10-08",
      questionId: question.id,
      answer: "B",
    });
  });

  // Found in the final branch review: the daily check picked its figure by hand, so an invalid
  // figure_spec hid the question's stored figure. It now picks with drawnFigure, as the quiz does.
  it("picks the figure with drawnFigure: an invalid spec falls back to the stored image", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const invalid = { version: "figure-spec/1", type: "plane", parts: [{ kind: "blob" }] };
    render(
      <DailyChallenge
        math={{
          state: "ready",
          value: {
            day: "2026-10-08",
            subject: "math",
            question: { ...question, figure_spec: invalid, image_url: "/old.png" },
          },
        }}
        reading={{ state: "empty" }}
      />
    );
    // The question opens on the shared quiz shell, whose figure slot picks with drawnFigure.
    fireEvent.click(screen.getByRole("button", { name: "Answer the Math challenge" }));
    expect(document.querySelector('img[src="/old.png"]')).not.toBeNull();
    vi.restoreAllMocks();
  });

  it("a check that fails keeps the answer to send again, with the screen's own words", async () => {
    action.mockRejectedValueOnce(new Error("An error occurred in the Server Components render."));
    render(
      <DailyChallenge
        math={{
          state: "ready",
          value: { day: challengeDayKey(new Date()), subject: "math", question },
        }}
        reading={{ state: "empty" }}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Answer the Math challenge" }));
    fireEvent.click(screen.getAllByRole("radio")[1]);
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() =>
      expect(screen.getByText("The answer could not be checked. Try again.")).toBeTruthy()
    );
    expect(screen.queryByText(/Server Components/)).toBeNull();
    expect(screen.getAllByRole("radio")[1].getAttribute("aria-checked")).toBe("true");
    expect((screen.getByRole("button", { name: "Submit" }) as HTMLButtonElement).disabled).toBe(
      false
    );
  });

  it("a question of a day that has closed says so, not to try again", async () => {
    action.mockRejectedValueOnce(new Error("An error occurred in the Server Components render."));
    render(
      <DailyChallenge
        math={{ state: "ready", value: { day: "2026-10-08", subject: "math", question } }}
        reading={{ state: "empty" }}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Answer the Math challenge" }));
    fireEvent.click(screen.getAllByRole("radio")[1]);
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() =>
      expect(
        screen.getByText("This question has closed. Refresh the page for today's.")
      ).toBeTruthy()
    );
    expect(screen.queryByText(/Server Components/)).toBeNull();
    expect(screen.getAllByRole("radio")[1].getAttribute("aria-checked")).toBe("true");
    expect((screen.getByRole("button", { name: "Submit" }) as HTMLButtonElement).disabled).toBe(
      false
    );
  });
});
