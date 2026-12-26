import { describe, expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { explanationProblems, type ExplanationQuestion } from "./check";
import { figureValues, findValue } from "./figure-values";
import { layoutFor, layoutOfQuestion, layoutOfSkill } from "./layouts";
import { findQuote } from "./quotes";
import { parseStructured, type StructuredExplanationInput } from "./schema";
import { explanationText } from "./to-text";

const choices = (...texts: string[]) =>
  texts.map((choice_text, i) => ({ letter: "ABCD"[i], choice_text }));

const ask = (extra: Partial<ExplanationQuestion> = {}): ExplanationQuestion => ({
  subject: "reading",
  answer_format: "multiple_choice",
  question_text: "Which choice best states the main idea of the text?",
  passage:
    "The kelp off Marrow Point thinned every summer. Divers who counted urchins there found that\nthe thinnest beds were always the ones with the “most urchins.”",
  passage_a: null,
  passage_b: null,
  passage_intro: null,
  figure_kind: null,
  figure_table_data: null,
  figure_chart_data: null,
  answer_choices: choices("Urchins thin the kelp.", "Kelp is new.", "Divers farm.", "It is cold."),
  ...extra,
});

const good: StructuredExplanationInput = {
  v: 1,
  short: "The thinnest beds were the ones with the most urchins, so the urchins thin the kelp.",
  steps: [{ title: "Find the pattern", text: "The divers found where the kelp was thinnest." }],
  marks: [{ quote: 'the ones with the "most urchins"', step: 1 }],
  wrong: { B: "The text never says it is new", C: "They count urchins", D: "Never mentioned" },
};

describe("the shape", () => {
  it("fills in the lists that were left out", () => {
    const e = parseStructured({
      v: 1,
      short: "Yes.",
      steps: [{ title: "Read", text: "Read it." }],
    });
    expect(e).toMatchObject({ marks: [], data: [], wrong: {}, calculator: [] });
  });
  it("is null for anything else, so the plain text is shown", () => {
    for (const x of [null, undefined, "text", {}, { v: 2 }, { v: 1, short: "", steps: [] }, []])
      expect(parseStructured(x)).toBeNull();
  });
});

describe("explanationProblems", () => {
  it("passes a good one", () => {
    expect(explanationProblems(ask(), "A", good)).toEqual([]);
  });
  it("finds a quote that is not in the passage, a missing slip and a letter", () => {
    const out = explanationProblems(ask(), "A", {
      ...good,
      short: "Choice B is wrong.",
      marks: [{ quote: "the coldest beds" }],
      wrong: { A: "Right", B: "No", C: "No" },
    });
    expect(out).toEqual([
      "short: names a choice by its letter",
      "wrong.D: nothing on this choice",
      "wrong.A: this is the right answer",
      'marks[0]: these words are not in the question: "the coldest beds"',
    ]);
  });
  it("asks a grammar explanation for its rule and a transition for its two ideas", () => {
    const grammar = ask({
      question_text:
        "Which choice completes the text so that it conforms to the conventions of Standard English?",
    });
    expect(explanationProblems(grammar, "A", good)).toContain(
      "rule: a grammar explanation leads with its rule"
    );
    const transition = ask({
      question_text: "Which choice completes the text with the most logical transition?",
    });
    expect(explanationProblems(transition, "A", good).join()).toContain("ideas:");
  });
  it("checks numbers against the table", () => {
    const table = ask({
      figure_kind: "table",
      figure_table_data: {
        header_row: ["Bed", "Urchins", "Kelp"],
        rows: [
          ["North", "1,240", "12"],
          ["South", "85", "61"],
        ],
      },
    });
    const with_ = (value: string) =>
      explanationProblems(table, "A", {
        ...good,
        data: [{ row: "north", column: "Urchins", value }],
      });
    expect(with_("1240")).toEqual([]);
    expect(with_("85")).toEqual(["data[0]: north, Urchins is not 85"]);
  });
});

describe("figureValues", () => {
  it("reads bars by category and group, wherever the figure is stored", () => {
    const spec = {
      type: "bar",
      frame: { categories: ["Oak", "Elm"] },
      parts: [
        { kind: "series", id: "s1", seriesKind: "bar", values: [12, 30] },
        { kind: "series", id: "s2", values: [[1, 44]] },
      ],
      labels: [
        { text: "2010", on: "s1" },
        { text: "2020", on: "s2" },
      ],
    };
    const values = figureValues({
      figure_spec: spec,
      figure_table_data: null,
      figure_chart_data: null,
    });
    expect(values).toEqual([
      { row: "Oak", column: "2010", value: "12", bar: { series: "s1", index: 0 } },
      { row: "Elm", column: "2010", value: "30", bar: { series: "s1", index: 1 } },
      { row: "Elm", column: "2020", value: "44" },
    ]);
    expect(findValue(values, { row: "elm", column: "2020", value: "44%" })?.value).toBe("44");
  });
});

describe("findQuote", () => {
  const text =
    "She said, “the walls—all four of\nthem—were <u>thick</u> with moss.” Then she left.";
  const lit = (q: string) => findQuote(text, q)?.map((s) => text.slice(s.start, s.end));
  it("reads past quote marks, line breaks, dashes and underlines", () => {
    expect(lit('"the walls - all four of them'.replace(" - ", "-"))).toEqual([
      "the walls—all four of\nthem",
    ]);
    expect(lit("were thick with moss.")).toEqual(["were <u>thick</u> with moss"]);
  });
  it("finds both sides of a quote with its middle left out", () => {
    expect(lit("The walls … with moss")).toEqual(["the walls", "with moss"]);
  });
  it("takes whole words only", () => {
    expect(lit("he walls")).toBeUndefined();
    expect(lit("")).toBeUndefined();
  });
});

describe("the layout a question gets", () => {
  it("has one for every one of the 72 skills", () => {
    for (const s of SKILLS72) {
      const layout = layoutOfSkill(s.id);
      expect(layout, s.id).not.toBeNull();
      expect(layout === "math", s.id).toBe(s.section === "Math");
    }
  });
  it("reads it from the question's own words when no skill is known", () => {
    const of = (question_text: string, extra = {}) =>
      layoutOfQuestion(ask({ question_text, ...extra }));
    expect(of("Which choice completes the text with the most logical transition?")).toBe(
      "transition"
    );
    expect(
      of("Which choice completes the text with the most logical and precise word or phrase?")
    ).toBe("word");
    expect(of("As used in the text, what does the word “fair” most nearly mean?")).toBe("word");
    expect(of("Based on the texts, how would the author of Text 2 respond to Text 1?")).toBe(
      "texts"
    );
    expect(of("The student wants to compare the two. Which choice uses the notes?")).toBe("notes");
    expect(of("Which choice most effectively uses data from the table?")).toBe("data");
    expect(of("What is x?", { subject: "math" })).toBe("math");
  });
  it("never lays a reading question out as math on a wrong tag", () => {
    expect(layoutFor(ask(), "m-percentages")).toBe("reading");
  });
});

describe("explanationText", () => {
  it("writes the bank's plain shape", () => {
    const e = parseStructured({ ...good, tip: "Look for a pattern" })!;
    expect(explanationText(e, ask(), "A")).toBe(
      [
        "The thinnest beds were the ones with the most urchins, so the urchins thin the kelp.",
        "",
        "1. Find the pattern. The divers found where the kelp was thinnest.",
        "",
        "The answer is “Urchins thin the kelp.”",
        "",
        "Why the others are wrong:",
        "• “Kelp is new.”: The text never says it is new.",
        "• “Divers farm.”: They count urchins.",
        "• “It is cold.”: Never mentioned.",
        "",
        "Tip: Look for a pattern.",
      ].join("\n")
    );
  });
});
