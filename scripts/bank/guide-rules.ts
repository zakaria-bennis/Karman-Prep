/*
 * What publish-round.ts asks of a written explanation once the repairs are in its question: the same rules
 * as check-guides.ts, which reads a batch folder. A COPY of that script's rules, on purpose (Dec 25, 2026):
 * the branch claude/three-hints changes check-guides.ts too, and the batch checks run it all the time.
 * Once that branch is in, let check-guides.ts import these and take `drawn` from ./drawn. Until then a rule
 * changed there has to be changed here. One rule is here only: the lights of the optional hints. Pure.
 */
import katex from "katex";
import { z } from "zod";
import { splitMathText } from "../../src/components/learn/math-segments";
import { drawingIssues } from "../../src/lib/figures/engine/checks";
import { boxForWidth, buildScene, defaultBox } from "../../src/lib/figures/engine/index";
import { parseFigureSpec } from "../../src/lib/figures/engine/spec";
import { figureValues, findValue } from "../../src/lib/explanations/figure-values";
import { uncolored } from "../../src/lib/explanations/guide";
import { guideProblems, vagueWord } from "../../src/lib/explanations/guide-check";
import { guidePart, guideSchema, type WrittenGuide } from "../../src/lib/explanations/guide-schema";
import { guideText, holdsWords } from "../../src/lib/explanations/guide-text";
import { findQuote, quotableTexts } from "../../src/lib/explanations/quotes";
import { evaluateQuizAnswer } from "../../src/lib/quiz-session";
import type { QuizQuestionWithChoices, StudentQuizQuestion } from "../../src/types/quiz";

/** A guide as its writer leaves it: guides/<id>.json. */
export type WrittenFile = { solved?: string; hint?: string; guide?: unknown };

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

/** The hints a guide may carry (claude/three-hints). check-hints.ts judges their words; what a repair can
 *  break is a light, so each has to be found in the question as it now reads. */
const hintsSchema = z.object({
  hints: z
    .array(z.object({ spots: z.array(z.record(z.string(), z.unknown())).default([]) }))
    .optional(),
});
function unlitHints(q: StudentQuizQuestion, guide: unknown): string[] {
  const parsed = hintsSchema.safeParse(guide);
  if (!parsed.success) return ["hints: not in their shape"];
  const texts = quotableTexts(q).map((t) => drawn(t, q.subject === "math"));
  const values = figureValues(q);
  return (parsed.data.hints ?? []).flatMap(({ spots }, i) =>
    spots.flatMap((spot) => {
      const part = guidePart.safeParse(spot);
      if (!part.success) return [`hints[${i}]: a light not in its shape`];
      const p = part.data;
      const lit = "row" in p ? findValue(values, p) : texts.some((t) => findQuote(t, p.words));
      return lit
        ? []
        : [`hints[${i}]: "${"row" in p ? p.row : p.words.slice(0, 60)}" lights nothing`];
    })
  );
}

/** Everything wrong with a written guide; [] when it can be kept. `accepted`: every answer the site
 *  accepts, for a question with more than one ("what is one possible value"). */
export function writtenProblems(
  q: StudentQuizQuestion,
  key: string,
  written: WrittenFile,
  accepted?: string[]
): string[] {
  const right = (answer: string) =>
    evaluateQuizAnswer(answer, {
      ...q,
      reviewed_numeric_answers: accepted,
      correct_answer: key,
      numeric_tolerance: null,
    } as unknown as QuizQuestionWithChoices);
  const out = guideProblems(q, key, written.guide);
  if (!written.solved) out.push("solved: say what you got before reading the key");
  else if (!right(written.solved)) out.push(`solved: ${written.solved}, but the key is ${key}`);
  const g = guideSchema.safeParse(written.guide);
  if (!g.success) return out;
  out.push(...unlit(q, g.data), ...badStages(g.data), ...unlitHints(q, written.guide));
  if (q.answer_format !== "multiple_choice")
    for (const w of g.data.wrong)
      if (right(w.answer)) out.push(`wrong.${w.answer}: this would be marked right`);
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
