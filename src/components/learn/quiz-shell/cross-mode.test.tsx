// @vitest-environment jsdom
// A phone's cross-out switch: on, a tap on an answer crosses it out and a second tap brings it
// back; off, a tap picks again. The same for worded, table and graph answers.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QuizShell } from "./QuizShell";
import { modeFor } from "@/lib/quiz/mode";
import { FIXTURE } from "../../../../tests/quiz-shell/fixture/questions";
import { FIGURE_SPEC_VERSION } from "@/lib/figures/engine/spec";
import { loadFigureEngine } from "@/components/learn/figures/engine-loader";

await loadFigureEngine();

vi.mock("@/app/learn/saved-question-actions", () => ({
  actionSetBookmark: vi.fn(async () => ({ saved: true })),
  actionFlagForTutor: vi.fn(async () => undefined),
  actionReportProblem: vi.fn(async () => undefined),
}));

const fixture = FIXTURE.map((f) => f.q);
const isWorded = (q: (typeof fixture)[number]) =>
  q.answer_choices.length > 0 && q.answer_choices.every((c) => !c.choice_table_data);
// the fixture has no graph answers: a worded question given four lines
const graphs = (() => {
  const q = fixture.find(isWorded)!;
  return {
    ...q,
    id: "graph-answers",
    answer_choices: q.answer_choices.map((c, i) => ({
      ...c,
      choice_text: "",
      choice_figure_spec: {
        version: FIGURE_SPEC_VERSION,
        type: "plane",
        frame: { x: [-5, 5], y: [-5, 5], step: 1 },
        parts: [{ kind: "function", id: "f", latex: `y=x+${i}` }],
        labels: [],
        marks: [],
      },
    })),
  };
})();
const questions = [...fixture, graphs];
const width = window.innerWidth;
const kinds = {
  worded: questions.findIndex(isWorded),
  table: questions.findIndex(
    (q) => q.answer_choices.length > 0 && q.answer_choices.every((c) => c.choice_table_data)
  ),
  graph: questions.indexOf(graphs),
};

beforeEach(() => {
  sessionStorage.clear();
  window.innerWidth = 390;
});
afterEach(() => {
  window.innerWidth = width;
});

describe("the phone's cross-out switch", () => {
  it.each(Object.entries(kinds))("%s answers: out, back, then picked", (kind, index) => {
    expect(index, `the fixture has a question with ${kind} answers`).toBeGreaterThanOrEqual(0);
    render(
      <QuizShell
        mode={modeFor("skill", { hasTutor: false })}
        questions={questions}
        attemptKey={`cross-${kind}`}
        index={index}
        section="Math"
        onNavigate={vi.fn()}
        onSubmit={vi.fn()}
        reviews={{}}
      />
    );
    expect(document.querySelectorAll("[data-figure-choice]")).toHaveLength(
      kind === "graph" ? 4 : 0
    );
    const toggle = screen.getByRole("button", { name: "Cross out answers" });
    const first = () => screen.getAllByRole("radio")[0];
    const crossed = () => first().closest('[class*="crossed"]') !== null;

    fireEvent.click(toggle);
    fireEvent.click(first());
    expect(crossed()).toBe(true);
    expect(first()).toHaveAttribute("aria-checked", "false");
    fireEvent.click(first());
    expect(crossed()).toBe(false);

    // crossed out, then the switch off: it cannot be picked until it is brought back
    fireEvent.click(first());
    fireEvent.click(toggle);
    expect(first()).toBeDisabled();
    fireEvent.click(toggle);
    fireEvent.click(first());
    fireEvent.click(toggle);
    fireEvent.click(first());
    expect(first()).toHaveAttribute("aria-checked", "true");
  });
});
