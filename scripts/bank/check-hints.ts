/*
 * Checks written hints (`hints` of explanation_parts, version 2) before a second reader sees them, and
 * before anything reaches the bank. Reads files only.
 *
 *   npx tsx scripts/bank/check-hints.ts <folder> [question id...]
 *
 * The folder holds questions/<id>.json (the question as a student gets it), keys.json (id to stored answer)
 * and hints.json: { "<id>": [{ "say": "...", "spots": [...] }] }. NOTE lines are for the writer to weigh:
 * a word that only the right choice has may be one the question itself uses.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import katex from "katex";
import { splitMathText } from "../../src/components/learn/math-segments";
import { vagueWord } from "../../src/lib/explanations/guide-check";
import { guideSchema } from "../../src/lib/explanations/guide-schema";
import { findQuote, quotableTexts } from "../../src/lib/explanations/quotes";
import { tellingWords } from "../../src/lib/hints/hints";
import type { StudentQuizQuestion } from "../../src/types/quiz";

const [folder, ...only] = process.argv.slice(2);
if (!folder) throw new Error("usage: check-hints.ts <folder> [question id...]");
const read = (path: string) => JSON.parse(readFileSync(path, "utf8")) as unknown;
const keys = read(join(folder, "keys.json")) as Record<string, string>;
const hints = read(join(folder, "hints.json")) as Record<string, unknown>;
const LONGEST = 230;

const typeset = (latex: string) => {
  try {
    katex.renderToString(latex, { throwOnError: true, strict: false });
    return true;
  } catch {
    return false;
  }
};

function look(id: string): { fix: string[]; note: string[] } {
  const fix: string[] = [];
  const note: string[] = [];
  if (!hints[id]) return { fix: ["not written yet"], note };
  const parsed = guideSchema.shape.hints.unwrap().safeParse(hints[id]);
  if (!parsed.success)
    return { fix: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`), note };
  const q = read(join(folder, "questions", `${id}.json`)) as StudentQuizQuestion;
  const texts = quotableTexts(q);
  const right = q.answer_choices.find((c) => c.letter === keys[id])?.choice_text ?? keys[id];
  if (parsed.data.length < 3) note.push(`only ${parsed.data.length}: say why in notes.md`);
  parsed.data.forEach(({ say, spots }, i) => {
    const at = `hint ${i + 1}`;
    if (say.length > LONGEST) fix.push(`${at}: ${say.length} characters, at most ${LONGEST}`);
    const vague = vagueWord(say);
    if (vague) fix.push(`${at}: vague word ("${vague}")`);
    if (/\bchoices? \(?[A-D]\b/i.test(say.replace(/choices? a\b/g, "")))
      fix.push(`${at}: names a choice`);
    if (/\b(correct|wrong|incorrect|right) (choice|answer|option)/i.test(say))
      fix.push(`${at}: speaks of the right or wrong choice`);
    for (const s of splitMathText(say, false, true, true))
      if ("latex" in s && !typeset(s.latex)) fix.push(`${at}: math does not typeset: ${s.latex}`);
    if (right.trim().length > 3 && say.toLowerCase().includes(right.trim().toLowerCase()))
      fix.push(`${at}: says the answer`);
    const tells = tellingWords(
      { hint: null, correct_answer: keys[id], answer_choices: q.answer_choices },
      say
    );
    if (tells.length) note.push(`${at}: only the right choice has "${tells.join('", "')}"`);
    if (!spots.length) note.push(`${at}: lights nothing`);
    for (const p of spots) {
      if ("row" in p) continue;
      if (/^[A-D]$/.test(p.in)) fix.push(`${at}: lights a choice`);
      else if (!texts.some((t) => findQuote(t, p.words)))
        fix.push(`${at}: "${p.words.slice(0, 60)}" is not in the question`);
      else if (p.words.length > 190) fix.push(`${at}: lights a whole paragraph`);
    }
  });
  return { fix, note };
}

const ids = only.length
  ? only
  : readdirSync(join(folder, "questions")).map((f) => f.replace(/\.json$/, ""));
let bad = 0;
for (const id of ids) {
  const { fix, note } = look(id);
  if (fix.length) bad++;
  console.log(
    `${fix.length ? "FIX " : "ok  "} ${id}${[...fix, ...note.map((n) => `NOTE ${n}`)].map((p) => `\n       ${p}`).join("")}`
  );
}
console.log(`${ids.length - bad} of ${ids.length} pass`);
process.exitCode = bad ? 1 : 0;
