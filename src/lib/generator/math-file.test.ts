/* A file of finished Math questions becomes what the loader stores, or is refused whole with its faults. */
import { describe, expect, it } from "vitest";
import { buildCatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { table } from "./math/core/figures";
import { parseMathFile } from "./math-file";
import { batchManifestSha, evidenceFor, fingerprint, freshOnly, rowsFor, sealOf } from "./store";

const choice = {
  slot: "T1",
  skill: "m-solving-linear-equations",
  level: 2,
  real_form: null,
  question_text: "What is \\(2+3\\)?",
  format: "multiple_choice",
  choices: { A: "4", B: "5", C: "6", D: "7" } as Record<string, string> | null,
  correct: "B",
  why: { A: "4 is one too few.", C: "6 is \\(2(3)\\).", D: "7 is two too many." } as Record<
    string,
    string
  >,
  steps: ["Start at 2.", "Count up 3: \\(2+3=5\\)."],
  next_time: "Count up from the first number.",
  hints: ["Start at the first number.", "Count up.", "Count three times."],
  figure_spec: null as unknown,
  source: null,
};
const typed = {
  ...choice,
  slot: "T2",
  question_text: "What is \\(7\\) divided by \\(3\\)?",
  format: "numeric_entry",
  choices: null,
  correct: "7/3",
  why: { "3/7": "That is 3 divided by 7." },
};
const figure = table(
  ["x", "y"],
  [
    ["1", "2"],
    ["2", "4"],
  ]
);
const read = (...records: unknown[]) => parseMathFile(JSON.stringify(records), "test-batch");

describe("parseMathFile", () => {
  it("makes the loader's payload, and its rows pass the student gate", () => {
    const questions = read(choice, typed);
    expect(questions[0]).toMatchObject({
      stableId: "file:test-batch:T1",
      kind: "math-file",
      skill72: "m-solving-linear-equations",
      format: "mc",
      key: "B",
      difficulty: 2,
      hint: "Start at the first number.",
    });
    expect(questions[0].choices.filter((c) => c.correct).map((c) => c.text)).toEqual(["5"]);
    expect(questions[0].explanation).toContain("Choice A: 4 is one too few.");
    expect(questions[0].explanation).toContain("Tip: Count up from the first number.");
    expect(questions[1]).toMatchObject({ format: "spr", key: "7/3", choices: [] });
    for (const q of questions) {
      const rows = rowsFor(q, "test-batch", {
        question: "00000000-0000-4000-8000-000000000001",
        choices: q.choices.map((_, i) => `00000000-0000-4000-8000-00000000010${i}`),
      });
      const row = {
        ...rows.question,
        answer_choices: rows.choices,
      } as unknown as QuizQuestionWithChoices;
      const manifest = batchManifestSha("test-batch", questions);
      const evidence = evidenceFor(q, "test-batch", manifest, sealOf(row));
      expect(() => buildCatalogDeliverySnapshot(row, evidence)).not.toThrow();
    }
  });

  it("takes a decimal key, a price in a sentence and a figure", () => {
    const decimal = {
      ...typed,
      correct: "0.35",
      question_text: "A pen costs $1. What is 35% of it?",
    };
    expect(read(decimal)[0].key).toBe("0.35");
    const [q] = read({ ...choice, figure_spec: figure });
    expect(q.figure).toMatchObject({ type: "table" });
  });

  it.each([
    ["two choices alike", { choices: { A: "4", B: "5", C: "4 ", D: "7" } }, /two read the same/],
    ["a key that is no choice", { correct: "E" }, /"E" is not one of the choices/],
    ["a missing reason", { why: { A: "Low.", C: "High." } }, /no reason for wrong choice D/],
    ["a reason for the key", { why: { ...choice.why, B: "Right." } }, /"B" is not a wrong choice/],
    ["two hints", { hints: ["One.", "Two."] }, /exactly three/],
    ["an unknown skill", { skill: "m-nothing" }, /not a Math skill/],
    ["a Reading skill", { skill: "rw-main-idea" }, /not a Math skill/],
    ["level 8", { level: 8 }, /level/],
    ["a broken figure", { figure_spec: { ...figure, type: "blob" } }, /figure/],
    ["broken LaTeX", { question_text: "What is \\(\\frac{2\\)?" }, /KaTeX/],
    ["choices left out", { choices: null }, /choices: are missing/],
  ])("refuses %s", (_name, change, message) => {
    expect(() => read({ ...choice, ...change })).toThrow(message);
  });

  it.each([
    ["words for a key", { correct: "seven" }, /cannot be typed/],
    ["a key too long for the box", { correct: "2.33333" }, /cannot be typed/],
    ["a wrong value equal to the key", { why: { "14/6": "No." } }, /is the right answer/],
    ["choices", { choices: choice.choices }, /must be null/],
  ])("refuses a typed answer with %s", (_name, change, message) => {
    expect(() => read({ ...typed, ...change })).toThrow(message);
  });

  it("refuses the whole file and names every bad question", () => {
    const run = () =>
      read(choice, { ...typed, hints: [] }, { ...choice, slot: "T3" }, { ...typed, level: 0 });
    expect(run).toThrow(/question 2 \(T2\): hints/);
    expect(run).toThrow(/question 3 \(T3\): repeats another question/);
    expect(run).toThrow(/question 4 \(T2\): level/);
    expect(() => read(typed, { ...choice, slot: "T2" })).toThrow(/used twice/);
    expect(() => parseMathFile("{}", "test-batch")).toThrow(/JSON array/);
  });
});

describe("freshOnly", () => {
  it("leaves out what is stored already, by id or by what students see", () => {
    const questions = read(choice, typed);
    const none = () => ({ stable: new Set<string>(), prints: new Set<string>() });
    expect(freshOnly(questions, none(), new Set()).skipped).toBe(0);
    const original = new Set([fingerprint(questions[0])]);
    expect(freshOnly(questions, none(), original).questions).toEqual([questions[1]]);
    const seen = { stable: new Set([questions[1].stableId]), prints: new Set<string>() };
    expect(freshOnly(questions, seen, new Set())).toMatchObject({ skipped: 1 });
    expect(freshOnly(questions, seen, new Set()).questions).toEqual([]);
  });
});
