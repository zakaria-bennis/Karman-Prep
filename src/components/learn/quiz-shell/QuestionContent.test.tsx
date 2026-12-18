// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { PANE_QUESTIONS } from "@/app/dev/exam-panes/questions";
import { modeFor } from "@/lib/quiz/mode";
import { QuestionContent } from "./QuestionContent";
import { LeadPane } from "./LeadPane";

// A math question's words are one block in stored order (founder, 2026-12-17: "not splitting
// them between two different pieces"). Made-up questions from /dev/exam-panes only.
function words(key: keyof typeof PANE_QUESTIONS, stemPart: "all" | "ask" = "all") {
  const { container } = render(
    <QuestionContent
      q={PANE_QUESTIONS[key]}
      number={1}
      mode={modeFor("skill", { hasTutor: false })}
      ws={undefined}
      review={undefined}
      bookmarked={false}
      figureHere={false}
      stemPart={stemPart}
      hasCalculator={false}
      pickOffer={null}
      onAnswer={vi.fn()}
      onCross={vi.fn()}
      onToggleReview={vi.fn()}
      onToggleBookmark={vi.fn()}
    />
  );
  return container;
}

describe("a math question's words", () => {
  it("are one block holding the setup and the question, in stored order", () => {
    const c = words("math-plain");
    const blocks = c.querySelectorAll("[data-ink-block^='stem']");
    expect(blocks).toHaveLength(1);
    const text = blocks[0].textContent ?? "";
    expect(text.indexOf("A garden center sells")).toBe(0);
    expect(text.indexOf("How many large pots")).toBeGreaterThan(text.indexOf("either small"));
  });

  it("stay whole beside a figure, even when the shell asks for the question part", () => {
    const c = words("math-figure", "ask");
    expect(c.querySelector("[data-ink-block='stem']")?.textContent).toMatch(
      /^The graph of[\s\S]*For what value of/
    );
  });

  it("keep an equation line inside the block, drawn as one piece", () => {
    const c = words("math-equation");
    const stem = c.querySelector("[data-ink-block='stem']")!;
    expect(stem.querySelectorAll(".math-equation-line")).toHaveLength(1);
    expect(stem.textContent).toContain("A ball is thrown upward");
  });

  it("keep an inline equation in its sentence, as one piece of math", () => {
    const stem = words("math-inline").querySelector("[data-ink-block='stem']")!;
    expect(stem.querySelectorAll(".math-equation-line")).toHaveLength(0);
    expect(stem.querySelectorAll(".katex")).toHaveLength(1);
  });
});

describe("the left pane of a math question with a figure", () => {
  it("holds the figure and none of the words", () => {
    const { container } = render(
      <LeadPane
        q={PANE_QUESTIONS["math-figure"]}
        plan={{ kind: "lead", figure: true, text: false }}
        calculator={false}
      />
    );
    expect(container.textContent).not.toContain("The graph of");
    expect(container.querySelector("[data-ink-block='lead']")).toBeNull();
  });
});
