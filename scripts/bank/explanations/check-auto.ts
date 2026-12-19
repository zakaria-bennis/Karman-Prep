/*
 * Explanations pass (2026-11-29): automatic checks on proposals, on top of the blind checker.
 * Read only (reads the git-ignored snapshot and the proposal files). Built on
 * scripts/bank/check-explanations.ts (Nov 22), with tonight's extra rules:
 * no long dash or middle dot outside quotations, never "do the work", American spelling, and a
 * valid explanation figure in the lesson figure format (src/lib/lessons/figures.ts).
 *
 *   npx tsx scripts/bank/explanations/check-auto.ts <skill-id> <proposal.jsonl> [...]
 * Prints one JSON line per proposal: { id, ok, problems }.
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import katex from "katex";
import { splitMathText } from "../../../src/components/learn/math-segments";
import { evaluateQuizAnswer } from "../../../src/lib/quiz-session";
import {
  numericAnswerSetFromEvidence,
  reviewedNumericAnswers,
} from "../../../src/lib/question-bank/numeric-answer-set";
import type { Figure } from "../../../src/lib/lessons/figures";
import type { AnswerChoice, QuizQuestionWithChoices } from "../../../src/types/quiz";

export type Proposal = {
  id: string;
  explanation: string;
  hint: string;
  figure?: Figure | null;
  flags?: { type: string; note: string }[];
};
type Row = QuizQuestionWithChoices & {
  answer_choices: AnswerChoice[];
  key_entry: { raw_model_response: unknown } | null;
};

const SPAN = /\\\(([\s\S]*?)\\\)/g;
const prose = (t: string) => t.replace(SPAN, " ");
/** Prose outside math and outside quotations (a quoted passage may keep its own dashes). */
const ownWords = (t: string) =>
  prose(t)
    .replace(/“[^”]*”/g, " ")
    .replace(/"[^"\n]*"/g, " ");
const LETTER_PATTERNS: [RegExp, string][] = [
  [/\b(?:choice|choices|option|options)\s*\(?[A-D]\)?(?![A-Za-z])/i, "names a choice by letter"],
  [/\banswer\s*(?:is\s*)?\(?[A-D]\)?(?![A-Za-z'’])/, "names the answer by letter"],
  [/\(\s*[A-D]\s*\)/, "a letter in brackets"],
  [/^\s*[A-D][.):]\s/m, "a line that starts with a letter"],
  [
    /\b[A-D]\s+(?:is|was|would be)\s+(?:correct|incorrect|wrong|right|the answer)/,
    "a letter judged",
  ],
];
const BRITISH =
  /\b(practis(e|ed|es|ing)|colours?|analys(e|ed|ing)|centre|behaviour|favour|organis(e|ed|es|ing|ation)|recognis(e|ed|es|ing)|realis(e|ed|es|ing)|summaris(e|ed|es|ing)|emphasis(e|ed|es|ing)|criticis(e|ed|es|ing)|labelled|modelled|travelled|metre|litre|defence|grey)\b/i;

function norm(t: string): string {
  return t
    .replace(/\[\[\/?[ui]\]\]|<\/?[ui]>/g, "")
    .replace(/\{,\}/g, ",")
    .replace(/\\([%$&#])/g, "$1")
    .replace(/\\text\{([^{}]*)\}/g, "$1")
    .replace(/\\\(|\\\)|\$/g, "")
    .replace(/\\left|\\right|\\,|\\!|\;|\\displaystyle/g, "")
    .replace(/\\dfrac|\\tfrac/g, "\\frac")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[−–—]/g, "-")
    .replace(/…/g, "")
    .replace(/\s+/g, "")
    .toLowerCase()
    .replace(/[.,;:!?"]+$/g, "");
}
const numbers = (t: string): string[] => norm(t).match(/\d+(?:\.\d+)?/g) ?? [];
function mentions(text: string, choice: string): boolean {
  const t = norm(text);
  const c = norm(choice).replace(/^"|"$/g, "");
  if (!c) return true;
  if (t.includes(c)) return true;
  if (c.length > 40 && t.includes(c.slice(0, 18))) return true;
  const want = numbers(choice);
  return (
    want.length > 0 &&
    text.split("\n").some((line) => {
      const have = numbers(line);
      return want.every((n) => have.includes(n));
    })
  );
}
function latexToValue(latex: string): string | null {
  let v = latex.trim();
  if (v.includes("=")) v = v.split("=").pop()!.trim();
  v = v
    .replace(/\\left|\\right|\\,|\\!/g, "")
    .replace(/\\[dt]?frac\s*\{\s*([^{}]+?)\s*\}\s*\{\s*([^{}]+?)\s*\}/g, "$1/$2")
    .replace(/\{,\}/g, "")
    .replace(/[−]/g, "-")
    .replace(/\s+/g, "")
    .replace(/^\((.*)\)$/, "$1");
  return /^-?(?:\d+\.?\d*|\.\d+)(?:\/\d+)?$/.test(v) ? v : null;
}

/** The lesson figure checks (src/lib/lessons/lessons.test.ts figureErrors), plus a known kind. */
const KINDS = new Set([
  "plane",
  "circle",
  "triangle",
  "angles",
  "solid",
  "shape",
  "balance",
  "numberLine",
  "tape",
  "data",
  "grid",
  "machine",
  "sample",
  "passage",
  "twoTexts",
  "notes",
  "road",
  "sentence",
  "timeline",
  "words",
]);
export function figureErrors(f: Figure): string[] {
  const out: string[] = [];
  const need = (ok: boolean, why: string) => ok || out.push(`figure ${f.kind}: ${why}`);
  if (!f || typeof f !== "object" || !KINDS.has((f as Figure).kind))
    return ["figure: unknown kind"];
  switch (f.kind) {
    case "triangle":
      need(
        Math.abs(f.angles[0] + f.angles[1] + f.angles[2] - 180) < 1e-9,
        "angles must sum to 180"
      );
      need(
        f.angles.every((a) => a > 0),
        "every angle must be above 0"
      );
      break;
    case "circle":
      need(f.angle > 0 && f.angle < 360, "angle must be between 0 and 360");
      break;
    case "angles":
      need(f.tilt >= 20 && f.tilt <= 89, "tilt must be 20 to 89");
      break;
    case "passage":
      need(Array.isArray(f.marks) && f.marks.length > 0, "needs marks");
      for (const m of f.marks ?? [])
        need(f.text.includes(m.find), `mark "${m.find}" is not in the text`);
      break;
    case "notes":
      need(
        f.pick.every((i) => i >= 0 && i < f.notes.length),
        "pick points past the notes"
      );
      break;
    case "words":
      need(f.words.filter((w) => w.fit).length === 1, "exactly one word must fit");
      need(/_{3,}/.test(f.sentence), "the sentence needs a blank (______)");
      break;
    case "sentence":
      for (const j of f.joints ?? [])
        need(j.after >= 0 && j.after < f.parts.length, "a joint points past the parts");
      if (f.link)
        need(
          [f.link.from, f.link.to].every((i) => i >= 0 && i < f.parts.length),
          "the link points past the parts"
        );
      break;
    case "tape":
      need(
        f.bars.every((b) => b.parts.every((p) => p.n > 0)),
        "every part needs n above 0"
      );
      break;
    case "plane":
      need(!f.x || f.x[0] < f.x[1], "x window runs backward");
      need(!f.y || f.y[0] < f.y[1], "y window runs backward");
      break;
    case "grid":
      need(
        f.cells.length === f.rows.length && f.cells.every((r) => r.length === f.cols.length),
        "cells must be rows by columns"
      );
      break;
    case "data":
      if (f.chart === "table") {
        need(
          f.rows.every((r) => r.length === f.head.length),
          "every row needs one cell per head"
        );
        for (const [r, c] of f.highlight ?? [])
          need(
            r >= 0 && r < f.rows.length && c >= 0 && c < f.head.length,
            "a highlight points past the table"
          );
      }
      if (f.chart === "bar") {
        const series = Array.isArray(f.values[0])
          ? (f.values as number[][])
          : [f.values as number[]];
        need(
          series.every((s) => s.length === f.labels.length),
          "one value per label"
        );
      }
      if (f.chart === "line")
        need(
          f.series.every((s) => s.values.length === f.labels.length),
          "one value per label"
        );
      if (f.chart === "box")
        need(
          f.five.every((v, i) => i === 0 || v >= f.five[i - 1]),
          "box out of order"
        );
      break;
  }
  return out;
}

export function problemsOf(row: Row | undefined, f: Proposal): string[] {
  const out: string[] = [];
  if (!row) return ["the question is not in the snapshot"];
  const text = f.explanation ?? "";
  const hint = f.hint ?? "";
  const n = text.trim().length;
  if (n < 300) out.push(`explanation too short (${n})`);
  if (n > 3400) out.push(`explanation too long (${n})`);
  if (hint.trim().length < 15 || hint.length > 220) out.push(`hint length ${hint.length}`);
  if (/\n/.test(hint.trim())) out.push("hint is more than one line");
  for (const [label, t] of [
    ["explanation", text],
    ["hint", hint],
  ] as const) {
    if (/–/.test(t)) out.push(`${label}: en dash`);
    if (/—/.test(ownWords(t))) out.push(`${label}: long dash outside a quotation`);
    if (/[·•]/.test(label === "hint" ? t : t.replace(/^• /gm, "")))
      out.push(`${label}: middle dot`);
    if (/\b(do|put in|doing|putting in) the work\b/i.test(t)) out.push(`${label}: "do the work"`);
    if (BRITISH.test(ownWords(t)))
      out.push(`${label}: British spelling (${BRITISH.exec(ownWords(t))![0]})`);
    if (/�|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(t)) out.push(`${label}: bad character`);
    if (/--/.test(prose(t))) out.push(`${label}: two hyphens in a row`);
    if (/__/.test(prose(t))) out.push(`${label}: two underscores in a row`);
    if (/\\\[|\\\]|\$\$/.test(t)) out.push(`${label}: display math`);
    if (/\$/.test(prose(t))) out.push(`${label}: a $ outside math`);
    if (/\*\*|`|^#{1,6}\s/m.test(t)) out.push(`${label}: Markdown`);
    if (/<\/?[a-z][^>]*>|\[\[\/?[ui]\]\]/i.test(t)) out.push(`${label}: HTML or display marker`);
    const opens = (t.match(/\\\(/g) ?? []).length;
    const closes = (t.match(/\\\)/g) ?? []).length;
    if (opens !== closes) out.push(`${label}: unbalanced \\( \\)`);
    for (const seg of splitMathText(t, false, true, true)) {
      if (seg.kind === "text") continue;
      try {
        katex.renderToString(seg.latex, { throwOnError: true, strict: "ignore" });
      } catch (e) {
        out.push(
          `${label}: KaTeX cannot draw "${seg.latex.slice(0, 40)}": ${(e as Error).message.slice(0, 60)}`
        );
      }
    }
    for (const [re, why] of LETTER_PATTERNS) if (re.test(prose(t))) out.push(`${label}: ${why}`);
  }
  if (f.figure) out.push(...figureErrors(f.figure));

  const stated = [...text.matchAll(/The answer is\s+([^\n]+)/g)].map((m) => m[1]);
  if (stated.length === 0) out.push('no "The answer is ..." sentence');
  if (stated.length > 1) out.push('more than one "The answer is ..." sentence');
  if (!/^Tip:\s/m.test(text)) out.push("no Tip line");
  const choices = [...(row.answer_choices ?? [])].sort((a, b) => a.letter.localeCompare(b.letter));
  const key = String(row.correct_answer).trim().toUpperCase();
  if (row.answer_format === "multiple_choice") {
    const right = choices.find((c) => c.letter === key);
    if (!right) out.push("the key has no choice");
    else if (
      right.choice_text &&
      stated.length &&
      !stated.some((s) => mentions(s, right.choice_text))
    )
      out.push("the stated answer is not the key's words");
    for (const c of choices) {
      if (c.letter === key || !c.choice_text) continue;
      if (!mentions(text, c.choice_text))
        out.push(`wrong choice not named: "${c.choice_text.slice(0, 40)}"`);
    }
    const bullets = (text.match(/^• /gm) ?? []).length;
    if (bullets < choices.length - 1) out.push(`only ${bullets} wrong-choice lines`);
    // a wrong-choice quote must point at one choice only (two choices often share opening words):
    // the quote's first part must open exactly one choice, and every later part must be in it
    for (const m of text.matchAll(/^• “(.+?)”:/gm)) {
      const cut = /(?:…|\.\.\.)\s*$/.test(m[1]);
      const parts = m[1]
        .split(/\s*(?:…|\.\.\.)\s*/)
        .map(norm)
        .filter((p) => p.length >= 1);
      if (!parts.length) continue;
      const fits = choices.filter((c) => {
        if (!c.choice_text) return false;
        const t = norm(c.choice_text);
        if (!cut && parts.length === 1) return t === parts[0];
        return t.startsWith(parts[0]) && parts.slice(1).every((p) => t.includes(p));
      });
      if (fits.length > 1)
        out.push(`wrong-choice quote fits ${fits.length} choices: "${m[1].slice(0, 40)}"`);
    }
    if (
      right?.choice_text &&
      norm(right.choice_text).length >= 5 &&
      mentions(hint, right.choice_text)
    )
      out.push("the hint gives the right choice's words");
  } else {
    const reviewed = reviewedNumericAnswers(
      row,
      numericAnswerSetFromEvidence(row.key_entry?.raw_model_response)
    );
    const graded = { ...row, reviewed_numeric_answers: reviewed } as QuizQuestionWithChoices;
    const values = stated.flatMap((s) => {
      const head = s.split(/,\s*which|;|\(which/)[0];
      const spans = [...head.matchAll(SPAN)].map((m) => latexToValue(m[1]));
      if (spans.length) return spans.filter((v): v is string => v !== null);
      return [...prose(head).matchAll(/[−-]?\d[\d,]*(?:\.\d+)?(?:\/\d+)?/g)].map((m) =>
        m[0].replace(/,/g, "").replace("−", "-")
      );
    });
    if (stated.length && values.length === 0) out.push("the stated answer has no value");
    else if (values.some((v) => !evaluateQuizAnswer(v, graded)))
      out.push(`a stated value is not accepted by the grader (${values.join(", ")})`);
    const answers = [String(row.correct_answer), ...(reviewed ?? [])].map((a) => a.trim());
    const stem = `${row.question_text ?? ""} ${row.passage ?? ""}`;
    for (const a of answers) {
      const plainA = a.replace(/^-/, "");
      if (
        plainA.length >= 2 &&
        new RegExp(`(^|[^\\d.])${plainA.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}([^\\d]|$)`).test(
          hint
        ) &&
        !stem.includes(plainA)
      )
        out.push("the hint states the answer");
    }
  }
  return [...new Set(out)];
}

export function loadSnapshot(skill: string): Map<string, Row> {
  const rows = JSON.parse(
    readFileSync(
      join(
        process.env.KARMAN_BANK_DATA ??
          join(homedir(), "Karman-Prep-bank-fixes-2026-12-01", "explanations-data"),
        "explanations",
        ".snapshot",
        `${skill}.json`
      ),
      "utf8"
    )
  ) as Row[];
  return new Map(rows.map((r) => [r.id, r]));
}

if (process.argv[1]?.endsWith("check-auto.ts")) {
  const [skill, ...files] = process.argv.slice(2);
  if (!skill || !files.length)
    throw new Error("usage: check-auto.ts <skill> <proposal.jsonl> [...]");
  const rows = loadSnapshot(skill);
  for (const file of files)
    for (const line of readFileSync(file, "utf8").split("\n").filter(Boolean)) {
      let p: Proposal;
      try {
        p = JSON.parse(line);
      } catch {
        console.log(
          JSON.stringify({ id: null, ok: false, problems: [`bad JSON line in ${file}`] })
        );
        continue;
      }
      const problems = problemsOf(rows.get(p.id), p);
      console.log(JSON.stringify({ id: p.id, ok: problems.length === 0, problems }));
    }
}
