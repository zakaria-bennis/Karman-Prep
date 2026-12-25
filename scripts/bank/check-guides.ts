/*
 * Checks a batch of written explanations (guides, version 2 of explanation_parts) before a second reader
 * sees them, and before anything reaches the bank. Reads and writes files only.
 *
 *   npx tsx scripts/bank/check-guides.ts <batch folder> [question id...]
 *
 * The folder holds questions/<id>.json (the question as a student gets it), keys.json (id to stored
 * answer) and guides/<id>.json: { "solved": "<the writer's own answer>", "hint": "...", "guide": {...} }.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import katex from "katex";
import { splitMathText } from "../../src/components/learn/math-segments";
import { drawingIssues } from "../../src/lib/figures/engine/checks";
import { boxForWidth, buildScene, defaultBox } from "../../src/lib/figures/engine/index";
import { parseFigureSpec } from "../../src/lib/figures/engine/spec";
import { uncolored } from "../../src/lib/explanations/guide";
import { guideProblems, vagueWord } from "../../src/lib/explanations/guide-check";
import { guideSchema, type WrittenGuide } from "../../src/lib/explanations/guide-schema";
import { guideText, holdsWords } from "../../src/lib/explanations/guide-text";
import { findQuote, quotableTexts } from "../../src/lib/explanations/quotes";
import { evaluateQuizAnswer } from "../../src/lib/quiz-session";
import type { QuizQuestionWithChoices, StudentQuizQuestion } from "../../src/types/quiz";

const [folder, ...only] = process.argv.slice(2);
if (!folder) throw new Error("usage: check-guides.ts <batch folder> [question id...]");
const read = (path: string) => JSON.parse(readFileSync(path, "utf8")) as unknown;
const keys = read(join(folder, "keys.json")) as Record<string, string>;

/** Every answer the site accepts, for a question with more than one ("what is one possible value"). */
const accepted = existsSync(join(folder, "accepted.json"))
  ? (read(join(folder, "accepted.json")) as Record<string, string[]>)
  : {};

const right = (q: StudentQuizQuestion, answer: string, key: string) =>
  evaluateQuizAnswer(answer, {
    ...q,
    reviewed_numeric_answers: accepted[q.id],
    correct_answer: key,
    numeric_tolerance: null,
  } as unknown as QuizQuestionWithChoices);

/** Math that will not typeset, wherever it stands. */
function badMath(text: string, bare: boolean): string[] {
  const all = bare
    ? [text]
    : splitMathText(text, false, true, true).flatMap((s) => ("latex" in s ? [s.latex] : []));
  return all.flatMap((latex) => {
    try {
      katex.renderToString(latex, { throwOnError: true, strict: false });
      return [];
    } catch (e) {
      return [
        `math does not typeset: ${latex.slice(0, 60)} (${(e as Error).message.slice(0, 80)})`,
      ];
    }
  });
}

/** The letters a student's page holds: typeset math is drawn in its own order ("5/2" as 2 over 5), so
 *  words that are in the stored text may still have nothing to light. */
function drawn(text: string, math: boolean): string {
  return splitMathText(text, math, true, true, math)
    .map((s) => {
      if (!("latex" in s)) return s.value;
      const html = katex.renderToString(s.latex, { throwOnError: false, strict: false });
      const letters = html
        .replace(/<span class="katex-mathml">[\s\S]*?<\/math><\/span>/g, "")
        .replace(/<[^>]+>/g, "")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&");
      // an equation on a line of its own is apart from the next, as on the page (lit-places.ts)
      return s.kind === "block" ? `\n${letters}\n` : letters;
    })
    .join("");
}

function unlit(q: StudentQuizQuestion, g: WrittenGuide): string[] {
  return Object.entries(g.parts).flatMap(([id, p]) => {
    if ("row" in p) return [];
    const choice = q.answer_choices.find((c) => c.letter === p.in);
    const texts = choice ? [choice.choice_text] : quotableTexts(q);
    return texts.some((t) => findQuote(drawn(t, q.subject === "math"), p.words))
      ? []
      : [`parts.${id}: "${p.words.slice(0, 60)}" is not one run of letters as the screen draws it`];
  });
}

/** A stage drawn as a computer and a phone draw it: a label with no room is silently left out otherwise. */
function badStages(g: WrittenGuide): string[] {
  const found = (g.stages ?? []).flatMap((s, i) => {
    const parsed = parseFigureSpec(s.figure);
    if (!parsed.ok || parsed.spec.type === "table") return [];
    const { spec } = parsed;
    return [
      { on: "a computer", box: defaultBox(spec) },
      { on: "a phone", box: boxForWidth(spec, PHONE) },
    ].flatMap(({ on, box }) =>
      drawingIssues(spec, buildScene(spec, box), box).map(
        (x) => `stages[${i}] on ${on}: ${x.detail}`
      )
    );
  });
  return [...new Set(found)];
}
/** The width a figure gets in the question pane of a small phone. */
const PHONE = 320;

function problemsOf(id: string): string[] {
  const path = join(folder, "guides", `${id}.json`);
  if (!existsSync(path)) return ["not written yet"];
  let written: { solved?: string; hint?: string; guide?: unknown };
  try {
    written = read(path) as typeof written;
  } catch (e) {
    return [`not JSON: ${(e as Error).message}`];
  }
  const q = read(join(folder, "questions", `${id}.json`)) as StudentQuizQuestion;
  const key = keys[id];
  const out = guideProblems(q, key, written.guide);
  if (!written.solved) out.push("solved: say what you got before reading the key");
  else if (!right(q, written.solved, key))
    out.push(`solved: ${written.solved}, but the key is ${key}`);
  const g = guideSchema.safeParse(written.guide);
  if (!g.success) return out;
  out.push(...unlit(q, g.data), ...badStages(g.data));
  if (q.answer_format !== "multiple_choice")
    for (const w of g.data.wrong)
      if (right(q, w.answer, key)) out.push(`wrong.${w.answer}: this would be marked right`);
  const say = [
    ...g.data.wrong.map((w) => w.say),
    ...g.data.steps.map((s) => s.say),
    ...(g.data.calculator ?? []).map((c) => c.why),
    g.data.next,
    written.hint ?? "",
  ];
  for (const t of say) out.push(...badMath(uncolored(t), false));
  for (const { math } of g.data.steps)
    if (math && !holdsWords(math)) out.push(...badMath(math, true));
  for (const c of g.data.calculator ?? []) if (c.line) out.push(...badMath(c.line, true));
  const hint = written.hint?.trim();
  if (!hint) out.push("hint: missing");
  else {
    if (hint.length > 170) out.push("hint: over 170 characters");
    const vague = vagueWord(hint);
    if (vague) out.push(`hint: vague word ("${vague}")`);
    if (/\bchoices? [A-D]\b/.test(hint)) out.push("hint: names a choice");
    const answer = q.answer_choices.find((c) => c.letter === key)?.choice_text;
    if (answer && answer.length > 3 && hint.toLowerCase().includes(answer.toLowerCase()))
      out.push("hint: gives the answer");
  }
  if (guideText(g.data, key).length > 4000)
    out.push("too long: over 4,000 characters as plain text");
  return out;
}

const ids = only.length
  ? only
  : readdirSync(join(folder, "questions")).map((f) => f.replace(/\.json$/, ""));
let bad = 0;
for (const id of ids) {
  const found = problemsOf(id);
  if (found.length) bad++;
  console.log(
    `${found.length ? "FIX " : "ok  "} ${id}${found.map((p) => `\n       ${p}`).join("")}`
  );
}
console.log(`${ids.length - bad} of ${ids.length} pass`);
process.exitCode = bad ? 1 : 0;
