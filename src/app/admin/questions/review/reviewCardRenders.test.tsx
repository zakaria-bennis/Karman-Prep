// @vitest-environment jsdom
// How many question cards draw again when one is ticked or opened on the import triage page (launch
// checklist, "Unnecessary React re-renders removed on the heavy screens", 2026-12-10). Each card draws
// maths with KaTeX; before, every tick or opening drew every card again. Now only the card that changed.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { QuizQuestionWithChoices } from "@/types/quiz";

const badges = vi.hoisted(() => ({ drawn: 0 }));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => {
  const router = { push: vi.fn(), refresh: vi.fn() };
  return { useRouter: () => router, useSearchParams: () => new URLSearchParams() };
});
vi.mock("@/app/admin/actions", () => ({
  actionAcceptAllBank: vi.fn(),
}));
vi.mock("./actions", () => ({ acceptImported: vi.fn(), rejectImported: vi.fn() }));
vi.mock("@/components/admin/StudentQuestionPreview", () => ({ default: () => null }));
vi.mock("./NodePicker", () => ({ NodePicker: () => null }));
vi.mock("@/components/admin/GraderVotesBadge", () => ({
  GraderVotesBadge: () => {
    badges.drawn++;
    return null;
  },
}));

import ReviewClient from "./ReviewClient";

const CARDS = 60;
const flagged = Array.from(
  { length: CARDS },
  (_, i) =>
    ({
      id: `f${i}`,
      question_text: `What is ${i} + 1?`,
      import_status: "needs_review",
      import_flag_type: "partial_emit",
      import_flag_reason: "a choice is missing",
      answer_choices: [
        { letter: "B", choice_text: `${i + 2}`, is_correct: false },
        { letter: "A", choice_text: `${i + 1}`, is_correct: true },
      ],
      explanation_per_choice: null,
      explanation_text: "Add one.",
      correct_answer: "A",
      concept_slug: null,
    }) as unknown as QuizQuestionWithChoices
);

afterEach(cleanup);

describe("the import triage list", () => {
  it("ticking or opening one card draws that card again, not the whole list", () => {
    render(
      <ReviewClient
        activeTab="flagged"
        questions={flagged}
        sourcePdfs={[]}
        counts={{ flagged: CARDS, bank: 0, skip: 0, partial_emit: CARDS }}
        activeFilters={{}}
      />
    );
    const perCard = badges.drawn / CARDS;
    badges.drawn = 0;
    const ticks = screen.getAllByRole("checkbox");
    act(() => void fireEvent.click(ticks[ticks.length - 3]));
    act(() => void fireEvent.click(ticks[ticks.length - 2]));
    act(() => void fireEvent.click(screen.getAllByText(/What is 7 \+ 1\?/)[0]));
    const cardsDrawn = badges.drawn / perCard;
    console.info(`2 ticks and 1 opening in ${CARDS} cards: ${cardsDrawn} cards drawn again`);
    expect(cardsDrawn).toBe(3);
  });

  it("names the domain, the level and the reason in words", () => {
    const one = {
      ...flagged[0],
      domain: "advanced_math",
      difficulty_level: 4,
      import_flag_type: null,
      import_flag_reason: null,
    } as unknown as QuizQuestionWithChoices;
    const { container } = render(
      <ReviewClient
        activeTab="flagged"
        questions={[one]}
        sourcePdfs={[]}
        counts={{ flagged: 1, bank: 0, skip: 0, partial_emit: 0 }}
        activeFilters={{}}
      />
    );
    for (const words of ["Advanced Math", "Level 4", "Held at import"])
      expect(screen.getAllByText(words).length).toBeGreaterThan(0);
    expect(container.textContent).not.toMatch(/advanced_math|diff |undefined|null/);
  });

  it("leaves the question's own choices in their order", () => {
    render(
      <ReviewClient
        activeTab="flagged"
        questions={flagged.slice(0, 1)}
        sourcePdfs={[]}
        counts={{ flagged: 1, bank: 0, skip: 0, partial_emit: 1 }}
        activeFilters={{}}
      />
    );
    expect(flagged[0].answer_choices.map((c) => c.letter)).toEqual(["B", "A"]);
  });
});
