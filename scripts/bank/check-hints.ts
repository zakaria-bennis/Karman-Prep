/*
 * Checks written hints (`hints` of explanation_parts, version 2) before a second reader sees them, and
 * before anything reaches the bank. Reads files only.
 *
 *   npx tsx scripts/bank/check-hints.ts <folder> [question id...]
 *
 * The folder holds questions/<id>.json (the question as a student gets it), repaired/<id>.json where a repair
 * of its words is waiting (the lights have to be found before and after), keys.json (id to stored answer)
 * and hints.json: { "<id>": [{ "say": "...", "spots": [...] }] }. NOTE lines are for the writer to weigh:
 * a word that only the right choice has may be one the question itself uses. --lights prints where every
 * light lands, with the words around it: the first place that fits can be the wrong one.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import katex from "katex";
import { splitMathText } from "../../src/components/learn/math-segments";
import { figureValues, findValue } from "../../src/lib/explanations/figure-values";
import { vagueWord } from "../../src/lib/explanations/guide-check";
import { guideSchema } from "../../src/lib/explanations/guide-schema";
import { findQuote, quotableTexts } from "../../src/lib/explanations/quotes";
import { tellingWords } from "../../src/lib/hints/hints";
import type { StudentQuizQuestion } from "../../src/types/quiz";
import { drawn } from "./drawn";

const args = process.argv.slice(2);
const lights = args.includes("--lights");
const [folder, ...only] = args.filter((a) => a !== "--lights");
if (!folder) throw new Error("usage: check-hints.ts <folder> [question id...]");
const read = (path: string) => JSON.parse(readFileSync(path, "utf8")) as unknown;
const keys = read(join(folder, "keys.json")) as Record<string, string>;
const hints = read(join(folder, "hints.json")) as Record<string, unknown>;
const LONGEST = 230;
/** Words that tell nothing when only the right choice happens to have them. "Both" and "each" do tell. */
const SMALL = new Set(
  "that this their there which with from when where what have been were into than then them they your will would could about".split(
    " "
  )
);

const typeset = (latex: string) => {
  try {
    katex.renderToString(latex, { throwOnError: true, strict: false });
    return true;
  } catch {
    return false;
  }
};

const around = (text: string, start: number, end: number) =>
  `${text.slice(Math.max(0, start - 25), start)}[${text.slice(start, end)}]${text.slice(end, end + 25)}`.replace(
    /\s+/g,
    " "
  );

function look(id: string, version = "questions"): { fix: string[]; note: string[] } {
  const fix: string[] = [];
  const note: string[] = [];
  if (!hints[id]) return { fix: ["not written yet"], note };
  const parsed = guideSchema.shape.hints.unwrap().safeParse(hints[id]);
  if (!parsed.success)
    return { fix: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`), note };
  const q = read(join(folder, version, `${id}.json`)) as StudentQuizQuestion;
  const texts = quotableTexts(q).map((t) => drawn(t, q.subject === "math"));
  const values = figureValues(q);
  const picked = q.answer_choices.find((c) => c.letter === keys[id]);
  const right = picked?.choice_text ?? keys[id];
  if (picked?.choice_table_data || picked?.choice_figure_spec)
    note.push(
      "the choices are tables or pictures: look yourself that no hint names what only one has"
    );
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
    ).filter((w) => !SMALL.has(w));
    if (tells.length) note.push(`${at}: only the right choice has "${tells.join('", "')}"`);
    if (!spots.length) note.push(`${at}: lights nothing`);
    for (const p of spots) {
      if ("row" in p) {
        if (!findValue(values, p)) fix.push(`${at}: ${p.row}, ${p.column} is not ${p.value}`);
        continue;
      }
      if (/^[A-D]$/.test(p.in)) {
        fix.push(`${at}: lights a choice`);
        continue;
      }
      const text = texts.find((t) => findQuote(t, p.words));
      if (!text)
        fix.push(`${at}: "${p.words.slice(0, 60)}" is not one run of letters on the screen`);
      else if (p.words.length > 190) fix.push(`${at}: lights a whole paragraph`);
      else if (lights)
        for (const { start, end } of findQuote(text, p.words) ?? [])
          note.push(`${at}: …${around(text, start, end)}…`);
    }
  });
  return { fix, note };
}

/** Words a hint quotes that stand in the question now, and no longer once it is repaired. */
function lostQuotes(id: string): string[] {
  const has = (version: string, words: string) =>
    quotableTexts(read(join(folder, version, `${id}.json`)) as StudentQuizQuestion).some((t) =>
      findQuote(t, words)
    );
  const said = JSON.stringify(hints[id] ?? "").match(/“[^”]+”/g) ?? [];
  return said
    .filter((w) => has("questions", w) && !has("repaired", w))
    .map((w) => `once repaired, ${w} is no longer in the question`);
}

const ids = only.length
  ? only
  : readdirSync(join(folder, "questions")).map((f) => f.replace(/\.json$/, ""));
let bad = 0;
for (const id of ids) {
  const { fix, note } = look(id);
  if (existsSync(join(folder, "repaired", `${id}.json`))) {
    fix.push(...lostQuotes(id));
    fix.push(
      ...look(id, "repaired")
        .fix.filter((f) => !fix.includes(f))
        .map((f) => `once repaired, ${f}`)
    );
  }
  if (fix.length) bad++;
  console.log(
    `${fix.length ? "FIX " : "ok  "} ${id}${[...fix, ...note.map((n) => `NOTE ${n}`)].map((p) => `\n       ${p}`).join("")}`
  );
}
console.log(`${ids.length - bad} of ${ids.length} pass`);
process.exitCode = bad ? 1 : 0;
