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
import { guideProblems } from "../../src/lib/explanations/guide-check";
import { guideSchema } from "../../src/lib/explanations/guide-schema";
import { guideText } from "../../src/lib/explanations/guide-text";
import { evaluateQuizAnswer } from "../../src/lib/quiz-session";
import type { QuizQuestionWithChoices, StudentQuizQuestion } from "../../src/types/quiz";

const [folder, ...only] = process.argv.slice(2);
if (!folder) throw new Error("usage: check-guides.ts <batch folder> [question id...]");
const read = (path: string) => JSON.parse(readFileSync(path, "utf8")) as unknown;
const keys = read(join(folder, "keys.json")) as Record<string, string>;

const right = (q: StudentQuizQuestion, answer: string, key: string) =>
  evaluateQuizAnswer(answer, {
    ...q,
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
  for (const t of say) out.push(...badMath(t.replace(/\{[123]:([^}]+)\}/g, "$1"), false));
  for (const { math } of g.data.steps)
    if (math && !math.includes("\\(")) out.push(...badMath(math, true));
  for (const c of g.data.calculator ?? []) if (c.line) out.push(...badMath(c.line, true));
  const hint = written.hint?.trim();
  if (!hint) out.push("hint: missing");
  else {
    if (hint.length > 170) out.push("hint: over 170 characters");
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
