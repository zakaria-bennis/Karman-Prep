/*
 * What is wrong with an explanation in parts, for the question it is about: the rules no shape can
 * hold (./schema.ts). A new question's explanation goes through this before it is kept, whoever
 * wrote it. An empty list means it can be shown. Pure: no network, no database.
 */
import type { StudentQuizQuestion } from "@/types/quiz";
import { figureValues, findValue } from "./figure-values";
import { layoutFor } from "./layouts";
import { findQuote, quotableTexts } from "./quotes";
import { structuredExplanation, type StructuredExplanation } from "./schema";

/** A choice named by its letter, which points at the wrong one once the choices are shuffled. */
const NAMES_A_LETTER =
  /\b(?:choices?|options?)\s*\(?[A-D]\)?(?![A-Za-z])|\banswer\s+(?:is\s+)?\(?[A-D]\)?(?![A-Za-z'’])|\(\s*[A-D]\s*\)|\b[A-D]\s+(?:is|was)\s+(?:correct|incorrect|wrong|right)/;

const outsideMath = (t: string) => t.replace(/\\\([\s\S]*?\\\)|\$[^$]*\$/g, " ");

function wordsOf(e: StructuredExplanation): [string, string][] {
  const all: [string, string | null | undefined][] = [
    ["short", e.short],
    ["rule", e.rule],
    ["goal", e.goal],
    ["tip", e.tip],
    ["ideas.first", e.ideas?.first],
    ["ideas.link", e.ideas?.link],
    ["ideas.second", e.ideas?.second],
    ...e.steps.flatMap((s, i): [string, string][] => [
      [`steps[${i}].title`, s.title],
      [`steps[${i}].text`, s.text],
    ]),
    ...Object.entries(e.wrong).map(([l, t]): [string, string | null | undefined] => [
      `wrong.${l}`,
      t,
    ]),
    ...e.calculator.map((c, i): [string, string] => [`calculator[${i}].why`, c.why]),
  ];
  return all.filter((x): x is [string, string] => typeof x[1] === "string");
}

export type ExplanationQuestion = Pick<
  StudentQuizQuestion,
  | "subject"
  | "answer_format"
  | "question_text"
  | "passage"
  | "passage_a"
  | "passage_b"
  | "passage_intro"
  | "figure_kind"
  | "figure_table_data"
  | "figure_chart_data"
  | "figure_spec"
> & { answer_choices: { letter: string; choice_text: string }[] };

export function explanationProblems(
  question: ExplanationQuestion,
  correctAnswer: string,
  input: unknown
): string[] {
  const parsed = structuredExplanation.safeParse(input);
  if (!parsed.success)
    return parsed.error.issues.map((i) => `${i.path.join(".") || "explanation"}: ${i.message}`);
  const e = parsed.data;
  const out: string[] = [];

  for (const [where, text] of wordsOf(e)) {
    if (NAMES_A_LETTER.test(outsideMath(text))) out.push(`${where}: names a choice by its letter`);
    const opens = (text.match(/\\\(/g) ?? []).length;
    if (opens !== (text.match(/\\\)/g) ?? []).length) out.push(`${where}: math left open`);
    if (/\*\*|`|^#{1,6}\s|<\/?[a-z][^>]*>/im.test(outsideMath(text))) out.push(`${where}: markup`);
  }

  // every wrong choice says where it goes wrong, and the right one never does
  const letters = question.answer_choices.map((c) => c.letter);
  const said = Object.entries(e.wrong)
    .filter(([, t]) => !!t)
    .map(([l]) => l);
  if (question.answer_format === "multiple_choice") {
    for (const l of letters)
      if (l !== correctAnswer && !said.includes(l)) out.push(`wrong.${l}: nothing on this choice`);
    if (said.includes(correctAnswer)) out.push(`wrong.${correctAnswer}: this is the right answer`);
  } else if (said.length) out.push("wrong: a typed answer has no choices");

  const texts = quotableTexts(question);
  e.marks.forEach((m, i) => {
    if (!texts.some((t) => findQuote(t, m.quote)))
      out.push(`marks[${i}]: these words are not in the question: "${m.quote.slice(0, 60)}"`);
  });
  const values = figureValues(question);
  e.data.forEach((d, i) => {
    if (!findValue(values, d))
      out.push(`data[${i}]: ${d.row}${d.column ? `, ${d.column}` : ""} is not ${d.value}`);
  });
  for (const [where, list] of [
    ["marks", e.marks],
    ["data", e.data],
  ] as const)
    list.forEach((m, i) => {
      if (m.step && m.step > e.steps.length) out.push(`${where}[${i}]: there is no step ${m.step}`);
    });

  const layout = e.layout ?? layoutFor(question);
  if (layout === "grammar" && !e.rule) out.push("rule: a grammar explanation leads with its rule");
  if ((layout === "transition" || layout === "texts") && !e.ideas)
    out.push(`ideas: a ${layout} explanation says how the two ideas meet`);
  if (layout === "data" && values.length && !e.data.length)
    out.push("data: name the numbers that settle it");
  if (e.calculator.length && question.subject !== "math")
    out.push("calculator: only a math question is typed into it");
  if (e.calculator.length && !e.calculator.some((c) => c.line || c.table))
    out.push("calculator: nothing is typed");
  return out;
}
