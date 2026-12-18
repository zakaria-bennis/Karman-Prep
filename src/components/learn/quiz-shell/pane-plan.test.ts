import { describe, expect, it } from "vitest";
import { PANE_QUESTIONS } from "@/app/dev/exam-panes/questions";
import type { StudentQuizQuestion } from "@/types/quiz";
import { clampSplit, splitForKey } from "./Divider";
import { panePlan } from "./pane-plan";

// The pane rule (founder, 2026-12-09), with made-up questions only (the repository is public).
const q = (over: Partial<StudentQuizQuestion>): StudentQuizQuestion => ({
  ...PANE_QUESTIONS["math-plain"],
  ...over,
});

describe("panePlan: Reading and Writing", () => {
  it("splits a completion question stored in one field with a single line break", () => {
    expect(panePlan(PANE_QUESTIONS.rw, "wide")).toEqual({
      kind: "lead",
      figure: false,
      text: true,
    });
  });
  it("splits a question set after a blank line", () => {
    expect(panePlan(PANE_QUESTIONS["rw-blank"], "wide").kind).toBe("lead");
  });
  it("splits a passage stored in its own field", () => {
    const rw = q({
      subject: "reading",
      passage: "Bees dance to tell one another where flowers are.",
      question_text: "Which choice best states the main idea of the text?",
    });
    expect(panePlan(rw, "wide")).toEqual({ kind: "passage" });
  });
  it("splits a question asked before its passage", () => {
    const rw = q({
      subject: "reading",
      question_text:
        "Which choice best describes the structure of the text?\n\nA potter tried three glazes. The last one held.",
    });
    expect(panePlan(rw, "wide").kind).toBe("lead");
  });
  it("is one pane on a phone and an upright tablet", () => {
    expect(panePlan(PANE_QUESTIONS.rw, "compact")).toEqual({ kind: "single" });
    expect(panePlan(PANE_QUESTIONS.rw, "medium")).toEqual({ kind: "single" });
  });
});

describe("panePlan: Math", () => {
  it("keeps a long question with no figure in one pane", () => {
    expect(panePlan(PANE_QUESTIONS["math-plain"], "wide")).toEqual({ kind: "single" });
  });
  it("keeps a question with a units note in one pane", () => {
    expect(panePlan(PANE_QUESTIONS["math-note"], "wide")).toEqual({ kind: "single" });
  });
  it("keeps a question whose setup was stored as a passage in one pane once folded in", () => {
    expect(panePlan(q({ question_text: "f(x) = 3x − 7\n\nWhat is f(2)?" }), "wide")).toEqual({
      kind: "single",
    });
  });
  it("splits a question with a drawn figure: the figure left, the words whole on the right", () => {
    expect(panePlan(PANE_QUESTIONS["math-figure"], "wide")).toEqual({
      kind: "lead",
      figure: true,
      text: false,
    });
  });
  it("keeps a figure question's words whole on a phone or an upright tablet", () => {
    expect(panePlan(PANE_QUESTIONS["math-figure"], "compact")).toEqual({ kind: "single" });
    expect(panePlan(PANE_QUESTIONS["math-figure"], "medium")).toEqual({ kind: "single" });
  });
  it("splits a question with a table", () => {
    const t = q({
      question_text: "The table shows a club's weekly sign-ups. How many joined in week 3?",
      figure_kind: "table",
      figure_table_data: { header_row: ["Week", "Sign-ups"], rows: [["1", "4"]] },
    } as Partial<StudentQuizQuestion>);
    expect(panePlan(t, "wide")).toEqual({ kind: "lead", figure: true, text: false });
  });
  it("splits a question with an image, even with no setup to move", () => {
    const t = q({ question_text: "What is the area of the shaded region?", image_url: "x.png" });
    expect(panePlan(t, "wide")).toEqual({ kind: "lead", figure: true, text: false });
  });
});

describe("divider", () => {
  it("holds the left pane between 25% and 75%", () => {
    expect(clampSplit(0.05)).toBe(0.25);
    expect(clampSplit(0.95)).toBe(0.75);
    expect(clampSplit(0.6)).toBe(0.6);
    expect(clampSplit(Number.NaN)).toBe(0.5);
  });
  it("moves five points an arrow press and jumps to the ends with Home and End", () => {
    expect(splitForKey(0.5, "ArrowLeft")).toBeCloseTo(0.45);
    expect(splitForKey(0.5, "ArrowRight")).toBeCloseTo(0.55);
    expect(splitForKey(0.74, "ArrowRight")).toBe(0.75);
    expect(splitForKey(0.5, "Home")).toBe(0.25);
    expect(splitForKey(0.5, "End")).toBe(0.75);
    expect(splitForKey(0.5, "a")).toBeNull();
  });
});
