/*
 * Finished, already checked Math questions from a file (a JSON array), turned into the form the loader
 * stores (scripts/generator/load.ts --math-file). One bad record refuses the whole file, with every
 * problem listed by question, so a file goes in complete or not at all.
 *
 * Not stored yet: the second and third hint, and the explanation in parts
 * (quiz_questions.explanation_parts), which rowsFor does not write. The reasons, steps and "next time"
 * go into the plain explanation_text, and the first hint into `hint`. Pure: no files, no database.
 */
import { z } from "zod";
import { guideText } from "@/lib/explanations/guide-text";
import { parseNumericAnswer } from "@/lib/numeric-answer";
import { isBlocking, questionDisplayProblems } from "@/lib/question-bank/display-check";
import { skills72In } from "@/lib/skills/ids72";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { figureIssues, fitsAnswerBox } from "./math/core/build";
import { renderIssues } from "./math/core/render";
import { fingerprint, rowsFor, type StorableQuestion } from "./store";

const LETTERS = ["A", "B", "C", "D"] as const;
const MATH_SKILLS = new Set(skills72In("Math").map((s) => s.id));

const text = z.string().trim().min(1, "is empty");
const recordSchema = z
  .strictObject({
    slot: text,
    skill: z.string().refine((id) => MATH_SKILLS.has(id), "is not a Math skill"),
    level: z.number().int().min(1).max(7),
    real_form: text.nullable(),
    question_text: text,
    format: z.enum(["multiple_choice", "numeric_entry"]),
    choices: z.strictObject({ A: text, B: text, C: text, D: text }).nullable(),
    correct: text,
    /** By letter; for a typed answer, by a wrong value a student may type. */
    why: z.record(z.string(), text),
    steps: z.array(text).min(1),
    next_time: text,
    hints: z.array(text).length(3, "must be exactly three"),
    figure_spec: z.unknown(),
    source: text.nullable(),
  })
  .superRefine((r, ctx) => {
    const bad = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    if (r.format === "numeric_entry") {
      if (r.choices) bad("choices", "must be null for a typed answer");
      if (!fitsAnswerBox(r.correct)) bad("correct", `"${r.correct}" cannot be typed as an answer`);
      const key = parseNumericAnswer(r.correct);
      for (const wrong of Object.keys(r.why))
        if (key !== null && parseNumericAnswer(wrong) === key)
          bad("why", `"${wrong}" is the right answer`);
      return;
    }
    if (!r.choices) return bad("choices", "are missing");
    const read = Object.values(r.choices).map((c) => c.replace(/\s+/g, "").toLowerCase());
    if (new Set(read).size !== read.length) bad("choices", "two read the same");
    if (!LETTERS.some((l) => l === r.correct))
      return bad("correct", `"${r.correct}" is not one of the choices`);
    for (const l of LETTERS)
      if (l !== r.correct && !r.why[l]) bad("why", `no reason for wrong choice ${l}`);
    for (const l of Object.keys(r.why))
      if (l === r.correct || !LETTERS.some((x) => x === l))
        bad("why", `"${l}" is not a wrong choice`);
  });

type MathRecord = z.infer<typeof recordSchema>;

function toStorable(
  r: MathRecord,
  figure: StorableQuestion["figure"],
  batch: string
): StorableQuestion {
  const id = `file:${batch}:${r.slot}`;
  return {
    stableId: id,
    kind: "math-file",
    skill72: r.skill,
    template: id,
    seed: r.slot,
    format: r.format === "multiple_choice" ? "mc" : "spr",
    questionText: r.question_text,
    figure,
    choices: r.choices
      ? LETTERS.map((letter) => ({
          letter,
          text: r.choices![letter],
          correct: letter === r.correct,
        }))
      : [],
    key: r.correct,
    explanation: guideText(
      {
        v: 2,
        parts: {},
        steps: r.steps.map((say) => ({ say })),
        wrong: Object.entries(r.why).map(([answer, say]) => ({ answer, say })),
        next: r.next_time,
      },
      r.correct
    ),
    hint: r.hints[0],
    difficulty: r.level,
    checks: { validator: "math-file/1", real_form: r.real_form, source: r.source },
  };
}

/** What would look wrong on the quiz screen, by the check every stored question goes through. */
function displayProblems(q: StorableQuestion): string[] {
  const rows = rowsFor(q, "check", { question: "check", choices: q.choices.map((c) => c.letter) });
  const row = { ...rows.question, answer_choices: rows.choices };
  return questionDisplayProblems(row as unknown as QuizQuestionWithChoices)
    .filter(isBlocking)
    .map((p) => `display: ${p.detail}`);
}

/** The file's questions in the loader's form. Throws with the whole list when any record is bad. */
export function parseMathFile(json: string, batch: string): StorableQuestion[] {
  const records: unknown = JSON.parse(json);
  if (!Array.isArray(records)) throw new Error("the Math file must be a JSON array");
  const questions: StorableQuestion[] = [];
  const problems: string[] = [];
  const slots = new Set<string>();
  const prints = new Set<string>();
  records.forEach((record: unknown, i) => {
    const slot = (record as { slot?: unknown } | null)?.slot;
    const name = `question ${i + 1}${typeof slot === "string" ? ` (${slot})` : ""}`;
    const parsed = recordSchema.safeParse(record);
    if (!parsed.success) {
      for (const issue of parsed.error.issues)
        problems.push(`${name}: ${issue.path.join(".") || "record"}: ${issue.message}`);
      return;
    }
    const r = parsed.data;
    const figure = figureIssues(r.figure_spec ?? null);
    const why = [...figure.problems];
    const texts = [
      r.question_text,
      ...Object.values(r.choices ?? {}),
      ...Object.values(r.why),
      ...r.steps,
      r.next_time,
      ...r.hints,
    ];
    for (const t of texts)
      for (const issue of renderIssues(t))
        // A price in a sentence ("$5") is right as it stands: the screen reads it as money.
        if (issue.problem !== "a dollar sign outside math")
          why.push(`render: ${issue.problem} in "${issue.text}"`);
    const q = toStorable(r, figure.spec, batch);
    if (!why.length) why.push(...displayProblems(q));
    if (slots.has(r.slot)) why.push("slot: used twice in this file");
    slots.add(r.slot);
    const print = fingerprint(q);
    if (prints.has(print)) why.push("repeats another question of this file");
    prints.add(print);
    problems.push(...why.map((p) => `${name}: ${p}`));
    questions.push(q);
  });
  if (problems.length)
    throw new Error(`the Math file is refused, nothing was loaded:\n- ${problems.join("\n- ")}`);
  return questions;
}
