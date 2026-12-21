/**
 * Does a question look right on the quiz screen? The founder's standard for how a question looks
 * (docs/design/question-display-standard.md) as rules that run by themselves: on the whole live
 * bank (scripts/question-display/check-bank.ts), every night, and on a generated question before a
 * student can be given it (src/lib/generator/persist.ts).
 *
 * The words go through the same layout the quiz screen uses (stem-layout.ts, math-stem-layout.ts,
 * math-segments.ts) and the figures through the same drawing code (display-checks.ts), so a rule
 * tests what a student sees and never the stored text alone. What only a screen can tell (a table
 * wider than its pane, words under a button) is measured by scripts/question-display/screen-check.mjs.
 */
import katex from "katex";
import { splitMathText } from "@/components/learn/math-segments";
import { parseSourceItalics } from "@/components/learn/source-italics";
import { parseSourceUnderlining } from "@/components/learn/source-underlining";
import { stretchParens } from "@/components/learn/stretch-parens";
import {
  figureChoiceProblems,
  figureProblems,
  type DisplayProblem,
} from "@/lib/figures/engine/display-checks";
import { parseFigureSpecs } from "@/lib/figures/engine/spec";
import { drawnFigure } from "@/lib/figures/question-figure";
import { layoutMathStem } from "@/lib/quiz/math-stem-layout";
import { layoutStem } from "@/lib/quiz/stem-layout";
import { mathSetupFoldedIn } from "@/lib/student-quiz-payload";
import type { AnswerChoice, QuizQuestion } from "@/types/quiz";
import { describeChoiceTable, isValidChoiceTableData } from "./choice-table";

export type { DisplayProblem };

export type CheckedQuestion = Pick<
  QuizQuestion,
  | "id"
  | "subject"
  | "answer_format"
  | "question_text"
  | "passage_intro"
  | "passage"
  | "passage_a"
  | "passage_b"
  | "figure_kind"
  | "figure_table_data"
  | "figure_chart_data"
  | "figure_geometry_data"
  | "figure_spec"
  | "image_url"
  | "figure_svg"
> & {
  answer_choices: Pick<
    AnswerChoice,
    "letter" | "choice_text" | "choice_table_data" | "choice_figure_spec"
  >[];
};

/** The question says its shaded region is an inequality's solutions. */
const SOLUTIONS =
  /shaded region[^.?]*(solutions?|satisf)|solution set[^.?]*shaded|shaded[^.?]*solutions?/i;

/** One text as the screen sets it: its words, and its pieces of math. */
function pieces(text: string, math: boolean, equationLines = false) {
  const words: string[] = [];
  const latex: string[] = [];
  for (const run of parseSourceUnderlining(text))
    for (const part of parseSourceItalics(run.text))
      for (const seg of splitMathText(part.text, math, true, true, equationLines))
        if (seg.kind === "text") words.push(seg.value);
        else latex.push(seg.latex);
  return { words, latex };
}

const RAW: [RegExp, string][] = [
  [/\\[a-zA-Z]{2,}|\\[()[\]{}]/, "math code shows as typed"],
  [/\[\[\/?[a-z]\]\]|<\/?[a-z][a-z0-9]*(?:\s[^<>]*)?\/?>/i, "a formatting mark shows as typed"],
  [/&(?:nbsp|amp|lt|gt|quot|#\d+);/i, "a web code shows as typed"],
  [/\bNaN\b|\[object/, "a missing value shows as typed"],
  [/�/, "an unreadable character"],
];

function textProblems(where: string, text: string, math: boolean, equation = false) {
  const out: DisplayProblem[] = [];
  const { words, latex } = pieces(text, math, equation);
  for (const w of words)
    for (const [pattern, what] of RAW) {
      const m = pattern.exec(w);
      if (m) out.push({ code: "raw_code", detail: `${where}: ${what} ("${m[0]}")` });
    }
  for (const l of latex)
    try {
      katex.renderToString(stretchParens(l), { throwOnError: true, strict: "ignore" });
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error);
      out.push({ code: "math_error", detail: `${where}: ${why.slice(0, 160)}` });
    }
  return out;
}

/** The question's words as the screen sets them: a paragraph, a note, a poem or an equation each. */
type Para = { text: string; kind: "prose" | "equation" | "other" };
function paragraphs(q: CheckedQuestion): Para[] {
  if (q.subject === "math")
    return layoutMathStem(q.question_text).flatMap((b) =>
      b.kind === "prose"
        ? b.paragraphs.map((text): Para => ({ text, kind: "prose" }))
        : b.lines.map((text): Para => ({ text, kind: b.kind === "display" ? "equation" : "other" }))
    );
  return layoutStem(q.question_text).flatMap((b): Para[] =>
    b.kind === "notes"
      ? b.items.map((text) => ({ text, kind: "other" }))
      : [{ text: b.text, kind: b.kind === "prose" ? "prose" : "other" }]
  );
}

/** Rows of a table typed into the words: "| x | y |", or cells set apart by tabs. */
const TYPED_TABLE = /^\s*\|.*\|.*\|\s*$|^[^\n\t]*\t[^\n\t]*\t|^\s*\|?\s*:?-{3,}:?\s*\|/m;

/** The words point at a figure the student should be looking at. */
const POINTS_AT_FIGURE = new RegExp(
  [
    String.raw`\b(?:figure|graph|diagram|table|chart|scatterplot|scatter plot|histogram|box plot|dot plot|bar graph|line graph)\b[^.?!]{0,40}\b(?:above|below)\b`,
    String.raw`\b(?:above|below|accompanying) (?:figure|graph|diagram|table|chart|scatterplot|histogram)`,
    String.raw`\bin the (?:figure|diagram|scatterplot|histogram)\b`,
    String.raw`\b(?:from|in) the (?:table|graph|chart) to\b`,
    String.raw`\bfigure not drawn to scale`,
    String.raw`\bThe (?:table|scatterplot|histogram|bar graph|line graph|dot plots?|box plots?|circle graph)s?(?: above| below)? (?:shows?|gives?|summarizes?|displays?|lists?|represents?)\b`,
    String.raw`\b(?:is|are) (?:shown|graphed) (?:above|below|in the graph)\b`,
  ].join("|"),
  "i"
);

function wordProblems(q: CheckedQuestion, figure: boolean): DisplayProblem[] {
  const math = q.subject === "math";
  const out: DisplayProblem[] = [];
  const paras = paragraphs(q);
  for (const p of paras)
    out.push(...textProblems("the question", p.text, math, math && p.kind !== "other"));
  const passages = [q.passage_intro, q.passage, q.passage_a, q.passage_b].filter(
    (t): t is string => !!t?.trim()
  );
  for (const t of passages) out.push(...textProblems("the passage", t, false));
  const all = [...passages, q.question_text].join("\n\n");

  if (!paras.some((p) => p.text.trim())) out.push({ code: "no_words", detail: "no question" });
  if (TYPED_TABLE.test(all))
    out.push({ code: "typed_table", detail: "a table is typed into the words" });
  for (const p of paras)
    if (/^[\s?.,;:!)\]”’"']+$/.test(p.text) && p.text.trim())
      out.push({ code: "lone_mark", detail: `"${p.text.trim()}" sits alone on a line` });
  // A sentence still in two halves: the layouts join them, so this fires only if they stop doing so.
  paras.forEach((p, i) => {
    const before = paras[i - 1]?.text;
    if (!before || p.kind !== "prose" || paras[i - 1].kind !== "prose") return;
    if (/^[a-z]{2,}\s/.test(p.text) && /[A-Za-z,]$/.test(before.trim()))
      out.push({
        code: "broken_sentence",
        detail: `a sentence breaks between "${before.trim().slice(-30)}" and "${p.text.slice(0, 30)}"`,
      });
  });
  if (/Underlined portion:/i.test(paras.map((p) => p.text).join("\n")))
    out.push({
      code: "underline",
      detail: "the underlined words are named on a line of their own",
    });
  else if (
    /\bunderlined\b/i.test(all) &&
    ![...paras.map((p) => p.text), ...passages].some((t) =>
      parseSourceUnderlining(t).some((r) => r.underlined)
    )
  )
    out.push({
      code: "underline",
      detail: "it asks about underlined words and none are underlined",
    });
  const mention = POINTS_AT_FIGURE.exec(all);
  if (!figure && mention)
    out.push({ code: "no_figure", detail: `it says "${mention[0]}" and shows no figure` });
  return out;
}

function choiceProblems(q: CheckedQuestion): DisplayProblem[] {
  if (q.answer_format === "numeric_entry") return [];
  const out: DisplayProblem[] = [];
  const math = q.subject === "math";
  const choices = [...q.answer_choices].sort((a, b) => (a.letter > b.letter ? 1 : -1));
  if (choices.length !== 4)
    out.push({ code: "choice_count", detail: `${choices.length} answers instead of 4` });
  const seen = new Map<string, string>();
  for (const c of choices) {
    let shown = c.choice_text?.trim() ?? "";
    if (c.choice_figure_spec != null) shown = JSON.stringify(c.choice_figure_spec);
    else if (c.choice_table_data != null) {
      if (!isValidChoiceTableData(c.choice_table_data)) {
        out.push({ code: "bad_table", detail: `answer ${c.letter}: its table cannot be drawn` });
        continue;
      }
      shown = describeChoiceTable(c.choice_table_data);
    } else out.push(...textProblems(`answer ${c.letter}`, shown, math));
    if (!shown) out.push({ code: "empty_choice", detail: `answer ${c.letter} is empty` });
    const twin = seen.get(shown.replace(/\s+/g, " "));
    if (shown && twin)
      out.push({ code: "twin_choices", detail: `answers ${twin} and ${c.letter} are the same` });
    seen.set(shown.replace(/\s+/g, " "), c.letter);
  }
  out.push(
    ...figureChoiceProblems(
      choices.map((c) => c.choice_figure_spec ?? null),
      SOLUTIONS.test(q.question_text)
    )
  );
  return out;
}

/**
 * Would this fault stop a question from being published? All but two kinds: a number under an axis
 * that a curve passes through (the answer can still be read, and the founder has not ruled on it),
 * and a fault only the narrowest phones show (the drawing code's to mend, not the question's).
 */
export const isBlocking = (p: DisplayProblem): boolean =>
  p.code !== "crossed_text" && !(p.at?.length === 1 && p.at[0] === "small phone");

/** Everything about a question that breaks the display standard; [] when it is right. */
export function questionDisplayProblems(raw: CheckedQuestion): DisplayProblem[] {
  const q = mathSetupFoldedIn(raw);
  const drawn = drawnFigure(q, parseFigureSpecs);
  const pictured = drawn !== null || q.answer_choices.some((c) => c.choice_figure_spec != null);
  const out: DisplayProblem[] = [];
  if (q.figure_spec != null)
    out.push(...figureProblems(q.figure_spec, SOLUTIONS.test(q.question_text)));
  if (q.figure_table_data != null && !isValidChoiceTableData(q.figure_table_data))
    out.push({ code: "bad_table", detail: "its table cannot be drawn" });
  out.push(...wordProblems(q, pictured), ...choiceProblems(q));
  return out;
}
