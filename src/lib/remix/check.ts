/*
 * What code can check about a remix, before anyone else reads it: the same shape as the original, a figure
 * our engine draws cleanly, one right answer in its place, quotes that are really in the text, and nothing
 * copied. Returns the faults in words the writer can act on, and the finished question when there are none.
 */
import { randomUUID } from "node:crypto";
import { parseNumericAnswer } from "@/lib/numeric-answer";
import { parseFigureSpecs, type FigureSpec } from "@/lib/figures/engine/spec";
import { isBlocking, questionDisplayProblems } from "@/lib/question-bank/display-check";
import { explanationProblems, type ExplanationQuestion } from "@/lib/explanations/check";
import { parseStructured, type StructuredExplanation } from "@/lib/explanations/schema";
import { difficultyBand } from "@/lib/generator/store";
import type { StudentQuizQuestion } from "@/types/quiz";
import { sampleChoices, sampleSpecs } from "../../../scripts/figures/sample-functions";
import { drawnChoices, figureOf, readingOf, wordCount, type RemixSource } from "./brief";
import type { RemixDraft } from "./draft";

export interface Remix {
  question: StudentQuizQuestion;
  answer: string;
  alsoRight: string[];
  explanation: StructuredExplanation;
}

const PASSAGES = ["passage_intro", "passage", "passage_a", "passage_b"] as const;
const words = (t: string) => t.toLowerCase().match(/[a-z0-9']+/g) ?? [];
const plain = (t: string) =>
  t
    .replace(/<\/?[a-z]+>/gi, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, " ")
    .trim();

/** What the SAT asks in the same words every time, which a remix must keep. */
const ASKED = /\b(?:Which|What|How|Based on|According to)\b[^.?!]*\?/g;

/** The share of the new text's eight-word runs that are also in the original. */
export function copied(from: string, to: string): number {
  const runs = (t: string) => {
    const w = words(t.replace(ASKED, " "));
    return Array.from({ length: Math.max(0, w.length - 7) }, (_, i) => w.slice(i, i + 8).join(" "));
  };
  const old = new Set(runs(from));
  const fresh = runs(to);
  return fresh.length ? fresh.filter((r) => old.has(r)).length / fresh.length : 0;
}

/** The quotations of three words or more in a piece of the explanation that are nowhere in the question.
 *  A cut marked with dots is read as the pieces around it. */
export function misquoted(said: string, question: string): string[] {
  const asked = words(plain(question)).join(" ");
  return [...plain(said).matchAll(/"([^"]+)"/g)]
    .map((m) => m[1])
    .filter((quote) => {
      const run = quote.split(/\.{3}|\u2026|_{3,}/).map((part) => words(part));
      return run.flat().length >= 3 && !run.every((part) => asked.includes(part.join(" ")));
    });
}

const viewOf = (v: readonly number[]) =>
  v.length === 4 ? { left: v[0], right: v[1], bottom: v[2], top: v[3] } : null;

/** The flat explanation as the parts it is kept in, with nothing where the writer left "", 0 or []. */
function inParts(e: RemixDraft["explanation"]) {
  const said = (t: string) => t.trim() || null;
  const step = (n: number) => (Number.isInteger(n) && n > 0 ? n : null);
  return {
    v: 1,
    short: e.short,
    rule: said(e.rule),
    goal: said(e.goal),
    ideas: said(e.ideas.first) && said(e.ideas.second) ? e.ideas : null,
    steps: e.steps.map((s) => ({ title: s.title, text: s.text, math: said(s.math) })),
    marks: e.marks.map((m) => ({ quote: m.quote, step: step(m.step) })),
    data: e.data.map((v) => ({ ...v, column: said(v.column), step: step(v.step) })),
    wrong: Object.fromEntries(e.wrong.map((w) => [w.letter, w.why])),
    calculator: e.calculator.map((c) => ({ line: said(c.line), why: c.why, view: viewOf(c.view) })),
    tip: said(e.tip),
  };
}

/** A figure from the writer's JSON, its curves drawn from their formulas; or why it cannot be. */
function readFigure(json: string): { specs: FigureSpec[]; list: boolean } | { fault: string } {
  let raw: unknown;
  try {
    // LaTeX inside JSON inside JSON: a backslash is easily written once too few, and the figure's JSON has
    // no use for \\f or \\t of its own
    raw = JSON.parse(json.replace(/(?<!\\)\\(?=[a-zA-Z])(?!u[0-9a-fA-F]{4})/g, "\\\\"));
  } catch {
    return { fault: "is not valid JSON" };
  }
  const parsed = parseFigureSpecs(raw);
  if (!parsed.ok) return { fault: parsed.errors.slice(0, 6).join("; ") };
  return { specs: parsed.specs, list: Array.isArray(raw) };
}

export function checkRemix(
  source: RemixSource,
  d: RemixDraft,
  /** How much harder than the original it was asked to be (aim.ts). */
  level = 0
): { ok: true; remix: Remix } | { ok: false; faults: string[] } {
  const faults: string[] = [];
  const id = randomUUID();
  const typed = source.answer_format !== "multiple_choice";

  // the same parts filled in
  for (const part of PASSAGES)
    if (!!source[part]?.trim() !== !!d[part].trim())
      faults.push(
        source[part]?.trim()
          ? `The original has a ${part} and yours is empty.`
          : `The original has no ${part}, so leave yours empty.`
      );
  if (!d.question.trim()) faults.push("The question is empty.");
  const before = readingOf({ ...source, question: source.question_text });
  const after = readingOf(d);
  const [longer, now] = [wordCount(before), wordCount(after)];
  if (source.subject !== "math" && Math.abs(now - longer) > Math.max(8, longer * 0.2))
    faults.push(
      `Yours is ${now} words before the choices; the original is ${longer}. Come within fifteen percent.`
    );
  // "\frac" with its backslash written once in JSON is read as a form feed and "rac"
  if (/\\[bftr]/.test(JSON.stringify(d).replace(/\\\\/g, "")))
    faults.push("A backslash in your LaTeX was written once: in JSON it is written twice.");
  for (const [mark, name] of [
    [/_{4,}/g, "blank"],
    [/<u>/gi, "underlined part"],
  ] as const) {
    const [a, b] = [before.match(mark)?.length ?? 0, after.match(mark)?.length ?? 0];
    if (a !== b) faults.push(`The original has ${a} ${name}(s) and yours has ${b}.`);
  }
  const passageOf = (q: Record<(typeof PASSAGES)[number], string | null>, question: string) =>
    PASSAGES.map((p) => q[p] ?? "")
      .join("\n")
      .trim() || question;
  if (
    source.subject !== "math" &&
    copied(passageOf(source, source.question_text), passageOf(d, d.question)) > 0.2
  )
    faults.push("Too many of the original's own sentences are still there. Write a new passage.");
  if (plain(before) === plain(after)) faults.push("This is the original question.");

  // the answer
  const letters = d.choices.map((c) => c.letter).join("");
  if (typed) {
    if (d.choices.length) faults.push("The original has no choices: the student types a number.");
    const value = parseNumericAnswer(d.answer);
    const size = d.answer.trim().replace(/^-/, "").length;
    if (value === null || size > 5)
      faults.push(`"${d.answer}" cannot be typed as an answer: five characters, a number.`);
    if (value !== null && value === parseNumericAnswer(source.correct_answer))
      faults.push("The answer is the same as the original's. Change it.");
    for (const other of d.also_right)
      if (parseNumericAnswer(other) === null)
        faults.push(`"${other}" in also_right is not a number a student could type.`);
  } else {
    if (letters !== "ABCD") faults.push(`The choices must be A, B, C and D, not "${letters}".`);
    const right = d.choices.find((c) => c.letter === d.answer.trim());
    if (!right) faults.push(`The answer "${d.answer}" is not one of the choices.`);
    const texts = d.choices.map((c) => plain(c.text + c.figure_json).toLowerCase());
    if (new Set(texts).size !== texts.length) faults.push("Two of the choices are the same.");
  }

  // the figure
  const old = figureOf(source);
  let figure: unknown = null;
  if (old.kind === "none" && d.figure_json.trim())
    faults.push("The original has no figure, so leave figure_json empty.");
  if (old.kind !== "none") {
    if (!d.figure_json.trim()) faults.push("The original has a figure and yours has none.");
    else {
      const read = readFigure(d.figure_json);
      if ("fault" in read) faults.push(`Your figure cannot be drawn: ${read.fault}.`);
      else {
        if (old.kind === "specs") {
          const types = (s: readonly FigureSpec[]) => s.map((x) => x.type).join(", ");
          if (types(old.specs) !== types(read.specs))
            faults.push(
              `The original's figure is ${types(old.specs)}; yours is ${types(read.specs)}.`
            );
          if (JSON.stringify(old.specs) === JSON.stringify(read.specs))
            faults.push("Your figure is the original's. Change its values.");
        }
        const drawn = sampleSpecs(read.specs);
        figure = read.list ? drawn : drawn[0];
      }
    }
  }
  let choiceFigures: (FigureSpec | null)[] = d.choices.map(() => null);
  if (drawnChoices(source) && !typed) {
    const read = d.choices.map((c) => readFigure(c.figure_json));
    const bad = read.findIndex((r) => "fault" in r);
    if (bad >= 0)
      faults.push(
        `The figure of choice ${d.choices[bad].letter} cannot be drawn: ${(read[bad] as { fault: string }).fault}.`
      );
    else choiceFigures = sampleChoices(read.map((r) => (r as { specs: FigureSpec[] }).specs[0]));
  } else if (d.choices.some((c) => c.figure_json.trim()))
    faults.push("The original's choices are words, so leave their figure_json empty.");

  const choices = d.choices.map((c, i) => ({
    id: randomUUID(),
    question_id: id,
    letter: c.letter,
    choice_text: c.text,
    choice_table_data: null,
    ...(choiceFigures[i] ? { choice_figure_spec: choiceFigures[i] } : {}),
  }));
  const filled = (t: string) => t.trim() || null;
  const question = {
    id,
    node_id: null,
    question_text: d.question,
    question_type: source.subject === "math" ? "math_computation" : "evidence_based",
    difficulty: difficultyBand(source.difficulty_level + level),
    difficulty_level: source.difficulty_level + level,
    answer_format: source.answer_format,
    hint: filled(d.hint),
    image_url: null,
    image_alt: null,
    subject: source.subject,
    topic_cluster: "",
    display_order: 1,
    passage_intro: filled(d.passage_intro),
    passage: filled(d.passage),
    passage_a: filled(d.passage_a),
    passage_b: filled(d.passage_b),
    figure_kind: null,
    figure_table_data: null,
    figure_chart_data: null,
    figure_geometry_data: null,
    ...(figure ? { figure_spec: figure } : {}),
    answer_choices: choices,
  } as unknown as StudentQuizQuestion;
  // how it would look on the quiz screen, by the rules every bank question is held to
  if (!faults.length)
    for (const p of questionDisplayProblems(
      question as unknown as Parameters<typeof questionDisplayProblems>[0]
    ).filter(isBlocking))
      faults.push(`On the screen: ${p.detail}.`);
  // the explanation, by the rules every explanation in parts is held to
  if (d.explanation.calculator.some((c) => c.view.length !== 0 && c.view.length !== 4))
    faults.push(
      "A calculator view is [left, right, bottom, top], or [] to leave the graph as it is."
    );
  const written = inParts(d.explanation);
  for (const p of explanationProblems(
    question as unknown as ExplanationQuestion,
    d.answer.trim(),
    written
  ))
    faults.push(`In the explanation, ${p}.`);
  const all = [after, ...question.answer_choices.map((c) => c.choice_text)].join(" ");
  for (const said of [d.explanation.short, ...d.explanation.steps.map((s) => s.text)])
    for (const quote of misquoted(said, all))
      faults.push(
        `The explanation puts "${quote}" in quotation marks, but those words are not in the question.`
      );
  if (words(d.explanation.short).length > 50)
    faults.push("The short explanation is too long: forty words at most.");
  const explanation = parseStructured(written);
  if (faults.length || !explanation) return { ok: false, faults };
  return {
    ok: true,
    remix: {
      question,
      answer: d.answer.trim(),
      alsoRight: d.also_right.map((a) => a.trim()).filter(Boolean),
      explanation,
    },
  };
}
