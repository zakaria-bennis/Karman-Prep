/*
 * What is wrong with a written guide, for the question it is about: the rules no shape can hold. Whoever
 * wrote it, it goes through this before it is kept, and a second reader solves the question again (the whole
 * process is in scripts/bank/prompts/explanation-style.md). An empty list means it can be shown. Pure.
 */
import { parseFigureSpec } from "@/lib/figures/engine/spec";
import { figureValues, findValue } from "./figure-values";
import type { ExplainedQuestion } from "./from-text";
import { uncolored, type Light } from "./guide";
import { guideSchema, type WrittenGuide } from "./guide-schema";
import { findQuote, quotableTexts } from "./quotes";
import { slideFrom, sliderAt } from "./slide";

// the founder, 2026-12-23: name every subject, never "it" or "the thing"
const VAGUE = /\b(it|it's|its|thing|things|stuff|somehow)\b/i;
const PRONOUN_START =
  /(^|[.?!]”? )(This|That|These|Those|They|He|She) (is|are|was|were|means|makes|gives|tells|does|has)\b/;
const QUOTED = /“[^”]*”/g;
const outsideMath = (t: string) => t.replace(/\\\([\s\S]*?\\\)/g, " ");
/** "Choice A" as the writer names it. A lone "(B)" or "B is wrong" is not how a guide speaks. */
const LOOSE_LETTER =
  /(?<![Cc]hoices? |, |and |or |[Vv]itamin |[\p{L}\p{N}_])[B-D](?![\p{L}\p{N}_]| ?[=(])/u;

/** The first vague word of ours; what is quoted, and math, may hold one. */
export const vagueWord = (text: string): string | undefined =>
  VAGUE.exec(outsideMath(text.replace(QUOTED, "“…”")))?.[0];

/** Everything a guide says, with where it says it. */
export const guideWords = (g: WrittenGuide): [string, string][] => [
  ...g.wrong.map((w): [string, string] => [`wrong.${w.answer}`, w.say]),
  ...g.steps.map((s, i): [string, string] => [`steps[${i}]`, s.say]),
  ...(g.calculator ?? []).map((c, i): [string, string] => [`calculator[${i}]`, c.why]),
  ["next", g.next],
];

export function guideProblems(q: ExplainedQuestion, answer: string, input: unknown): string[] {
  const parsed = guideSchema.safeParse(input);
  if (!parsed.success)
    return parsed.error.issues.map((i) => `${i.path.join(".") || "guide"}: ${i.message}`);
  const g = parsed.data;
  const out: string[] = [];
  const picks = q.answer_format === "multiple_choice";
  const letters = q.answer_choices.map((c) => String(c.letter));

  for (const [where, text] of guideWords(g)) {
    const plain = uncolored(text);
    const ours = plain.replace(QUOTED, "“…”");
    const vague = vagueWord(plain);
    if (vague) out.push(`${where}: vague word ("${vague}")`);
    if (PRONOUN_START.test(ours)) out.push(`${where}: a sentence starts on a pronoun`);
    if (plain.split("\\(").length !== plain.split("\\)").length)
      out.push(`${where}: math left open`);
    if (/\*\*|`|<\/?[a-z][^>]*>|\{[^123]/i.test(outsideMath(text))) out.push(`${where}: markup`);
    // a list of letters is put in order again once the choices are shuffled, so nothing may pair with it
    if (/\brespectively\b|\bthe former\b|\bthe latter\b/i.test(ours))
      out.push(`${where}: pairs words with letters by their order`);
    if (/desmos/i.test(plain)) out.push(`${where}: say "the calculator"`);
    if (picks && q.subject !== "math" && LOOSE_LETTER.test(outsideMath(ours)))
      out.push(`${where}: name a choice as "choice B"`);
    for (const s of outsideMath(plain).split(/(?<=[.?!]”?)\s+(?=[A-Z“])/))
      if (s.split(/\s+/).length > 42) out.push(`${where}: a sentence over 42 words`);
  }

  // every wrong choice says why, once; the right answer never does
  const said = g.wrong.map((w) => w.answer);
  if (new Set(said).size !== said.length) out.push("wrong: an answer is there twice");
  if (said.includes(answer)) out.push(`wrong.${answer}: this is the right answer`);
  if (picks) {
    for (const l of letters)
      if (l !== answer && !said.includes(l)) out.push(`wrong.${l}: nothing on this choice`);
    for (const l of said) if (!letters.includes(l)) out.push(`wrong.${l}: there is no such choice`);
  }

  // every part is really there, and every light names a part
  const values = figureValues(q);
  for (const [id, p] of Object.entries(g.parts)) {
    if ("row" in p) {
      if (!findValue(values, p)) out.push(`parts.${id}: ${p.row}, ${p.column} is not ${p.value}`);
      continue;
    }
    const texts =
      p.in === "text"
        ? quotableTexts(q)
        : p.in === "text1"
          ? [q.passage_a]
          : p.in === "text2"
            ? [q.passage_b]
            : p.in === "question"
              ? [q.question_text]
              : [q.answer_choices.find((c) => c.letter === p.in)?.choice_text];
    if (!texts.some((t) => !!t && findQuote(t, p.words)))
      out.push(`parts.${id}: not in the ${p.in}: "${p.words.slice(0, 60)}"`);
  }
  const used = new Set<string>();
  const lights: [
    string,
    Pick<Light, "tint" | "gray" | "labels" | "fill" | "front" | "without" | "comma">,
  ][] = [
    ...g.wrong.map((w): [string, Light] => [`wrong.${w.answer}`, w]),
    ...g.steps.map((s, i): [string, Light] => [`steps[${i}]`, s]),
    ...(g.calculator ?? []).map((c, i): [string, Light] => [`calculator[${i}]`, { tint: c.tint }]),
  ];
  const blank = quotableTexts(q).some((t) => /_{2,}/.test(t));
  for (const [where, l] of lights) {
    for (const id of [
      ...Object.keys(l.tint ?? {}),
      ...(l.gray ?? []),
      ...Object.keys(l.labels ?? {}).filter((k) => k !== "blank"),
    ]) {
      used.add(id);
      if (!g.parts[id]) out.push(`${where}: there is no part "${id}"`);
    }
    for (const id of Object.keys(l.labels ?? {})) {
      const p = g.parts[id];
      if (p && "in" in p && /^[A-D]$/.test(p.in))
        out.push(`${where}: the label of "${id}" stands on a choice, where no label is drawn`);
    }
    if (l.fill && !blank) out.push(`${where}: the question has no blank`);
    const at = l.front && g.parts[l.front.at];
    if (l.front) used.add(l.front.at);
    if (l.front && !(at && "in" in at && at.in === "text"))
      out.push(`${where}: "front" needs a part of the text where its sentence starts`);
    const word = l.front?.word ?? l.without;
    if (word && !l.fill?.toLowerCase().includes(word.toLowerCase()))
      out.push(`${where}: "${word}" does not stand in the blank`);
    if (l.comma && !(l.without && l.fill?.toLowerCase().includes(`${l.without.toLowerCase()},`)))
      out.push(`${where}: "comma" needs a word that leaves from between two commas`);
  }
  for (const id of Object.keys(g.parts)) if (!used.has(id)) out.push(`parts.${id}: never lit`);
  for (const [where, l] of lights)
    for (const [id, tone] of Object.entries(l.tint ?? {})) {
      const p = g.parts[id];
      if (tone === "no" && p && "in" in p && p.in === answer)
        out.push(`${where}: crosses out part of the right answer`);
    }

  // choices only ever leave, and the right one never does
  let before: string[] = [];
  g.steps.forEach((s, i) => {
    if (s.out?.includes(answer as "A")) out.push(`steps[${i}]: rules out the right answer`);
    if (before.length && !before.every((l) => s.out?.includes(l as "A")))
      out.push(`steps[${i}]: a choice that was ruled out is back`);
    before = s.out ?? before;
  });
  if (before.length && before.length !== letters.length - 1)
    out.push("steps: the last step leaves more than one choice");

  (g.stages ?? []).forEach((s, i) => {
    if (s.step > g.steps.length) out.push(`stages[${i}]: there is no step ${s.step}`);
    const figure = parseFigureSpec(s.figure);
    if (!figure.ok) out.push(...figure.errors.map((x) => `stages[${i}]: ${x}`));
  });
  if (g.calculator?.length) {
    if (q.subject !== "math") out.push("calculator: only a math question is typed into it");
    if (!g.calculator.some((c) => c.line || c.table)) out.push("calculator: nothing is typed");
    g.calculator.forEach((c, i) => {
      if (c.slider && !sliderAt(g.calculator!, i))
        out.push(`calculator[${i}]: a slider needs a line such as "r=-38", between its two ends`);
      if (c.slide !== undefined && !slideFrom(g.calculator!, i).length)
        out.push(`calculator[${i}]: no slider before this line steps to ${c.slide}`);
    });
  }
  return out;
}
