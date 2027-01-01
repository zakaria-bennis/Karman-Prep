/*
 * A quiz keeps a short card for each question it may ask, not the question itself: the words are read from
 * the bank when they are shown (run-questions.ts), as they were when the quiz was started. A quiz begun
 * before 2027-01-01 keeps whole copies instead; both are read here, and a whole copy is never rewritten. Pure.
 */
import { createHash } from "node:crypto";
import { z } from "zod";
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { explanationExtras, toStudentQuizQuestion } from "@/lib/student-quiz-payload";
import type { QuizQuestionWithChoices, StudentQuizQuestion } from "@/types/quiz";
import type { RunRecord, RunResponse } from "./run-types";

/** As it is saved. Short names: a quiz may keep hundreds. */
export const savedCardSchema = z
  .object({
    /** The question's id. */
    q: z.string().uuid(),
    /** The catalog skill it was served under. */
    k: z.string(),
    d: z.number(),
    /** The same for two questions with the same passage and wording (familyOf). */
    f: z.string().optional(),
    /** The typed answers its review accepts, when it has such a list: that is not in the question's row. */
    n: z.array(z.string()).optional(),
  })
  .strict();
export type SavedCard = z.infer<typeof savedCardSchema>;

/** A question of a run whose words have not been read: enough to choose, count and file it. */
export type RunCard = {
  binding: { questionId: string; catalogSkillId: string };
  student: { id: string; difficulty_level: number };
  card: SavedCard;
};
/** One whose words have been read for its card. */
type ReadQuestion = CatalogDeliverySnapshot & { card?: SavedCard };
export type RunQuestion = RunCard | ReadQuestion;

/** Whether a question's words, key and explanation are here: read for its card, or a whole copy. */
export const isRead = (q: RunQuestion): q is ReadQuestion => !q.card || "review" in q;

const normalise = (text: string | null | undefined) =>
  (text ?? "").toLowerCase().replace(/\s+/g, " ").trim();

/** Two questions with the same passage and wording never come in one set. */
export function familyOf(q: RunQuestion): string {
  if (q.card?.f) return q.card.f;
  if (!isRead(q)) return q.card.q;
  const text = [q.student.passage, q.student.question_text].map(normalise).join("\n");
  return createHash("sha256").update(text).digest("hex").slice(0, 10);
}

function cardOf(q: RunQuestion): SavedCard {
  if (q.card) return q.card;
  const s = q as CatalogDeliverySnapshot;
  const typed = s.answer.reviewedNumericAnswers;
  return {
    q: s.binding.questionId,
    k: s.binding.catalogSkillId,
    d: s.student.difficulty_level,
    f: familyOf(s),
    ...(typed ? { n: typed } : {}),
  };
}

/** The question as its card keeps it. */
export const asCard = (q: RunQuestion): RunCard => fromCard(cardOf(q));

function fromCard(card: SavedCard): RunCard {
  return {
    binding: { questionId: card.q, catalogSkillId: card.k },
    student: { id: card.q, difficulty_level: card.d },
    card,
  };
}

/** What a run row holds, read: cards, or the whole copies of an older run. */
export const fromSaved = (saved: readonly unknown[]): RunQuestion[] =>
  saved.map((x) =>
    !!x && typeof x === "object" && "q" in x
      ? fromCard(savedCardSchema.parse(x))
      : (x as CatalogDeliverySnapshot)
  );

/** What is written for a new run. */
export const toSaved = (questions: readonly RunQuestion[]): SavedCard[] => questions.map(cardOf);

/** What is written for a run that was read: an older run's whole copies stay as they are. */
export const toSavedAgain = (questions: readonly RunQuestion[]): unknown[] =>
  questions.map((q) => q.card ?? q);

/** A card with its question's words: exactly the copy a run used to keep, but for the bank's own seals,
 *  which are checked before a question is chosen and mean nothing after. `row` is public.question_body. */
export function withWords(question: RunCard, row: QuizQuestionWithChoices): ReadQuestion {
  const { card } = question;
  return {
    card,
    binding: { ...question.binding, stableQuestionId: "", payloadSha256: "" },
    // its difficulty stays the one it was served at
    student: {
      ...toStudentQuizQuestion(row),
      difficulty_level: card.d as StudentQuizQuestion["difficulty_level"],
    },
    answer: {
      correctAnswer: row.correct_answer,
      numericTolerance: row.numeric_tolerance,
      reviewedNumericAnswers: card.n ?? null,
      answerFormat: row.answer_format,
    },
    review: {
      explanation_text: row.explanation_text,
      explanation_per_choice: row.explanation_per_choice,
      desmos_strategy: row.desmos_strategy,
      ...explanationExtras(row),
    },
    evidence: {
      sourceVersion: null,
      contentSha256: "",
      studentContentSha256: "",
      pilotRowSha256: null,
      tagBindingManifestSha256: "",
    },
  };
}

/** What a finished run keeps: the questions it asked. Those it might have asked and never did are about four in
 *  five of a skill set's. Undefined when there is nothing to take off, or a whole copy is among them. */
export function keptCards(
  run: Pick<RunRecord, "snapshots" | "form" | "sequence">,
  responses: readonly Pick<RunResponse, "questionId">[]
): SavedCard[] | undefined {
  const asked = new Set([
    ...responses.map((r) => r.questionId),
    ...run.sequence,
    ...run.form.sections.flatMap((s) => [
      ...s.questionIds,
      ...(s.variants ? [...s.variants.easier, ...s.variants.harder] : []),
    ]),
  ]);
  const kept = run.snapshots.filter((q) => asked.has(q.student.id));
  if (!kept.length || kept.length === run.snapshots.length || kept.some((q) => !q.card)) return;
  return kept.map(cardOf);
}
