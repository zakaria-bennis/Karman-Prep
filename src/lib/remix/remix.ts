import { questionOf } from "@/lib/assembler/run-questions";
import { withBlanks } from "@/lib/assembler/mistake-set-run";
import "server-only";
/*
 * A student asks for a new question like the one they missed, answers it, and reads its explanation. The
 * same rule as the ask bar decides who may ask (src/lib/question-ask/ask.ts): the question is in their own
 * run, they have answered it, and they may already read its explanation. So a remix can never be used to
 * look into a test still open. Each is written for one mistake and one step of difficulty (aim.ts); one that
 * another student was given for the same is used again before a new one is written.
 */
import { aiOn } from "@/lib/ai/switches";
import { getPlan } from "@/lib/plans";
import { getOwnedRun, loadResponses } from "@/lib/assembler/run-store";
import { createAdminClient } from "@/lib/supabase/server";
import { skill72IdOfName } from "@/lib/bank/skills72";
import { loadSkill72OfQuestions } from "@/lib/bank/skills72-read";
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { seedOf } from "@/lib/play/server/shuffle-seed";
import { CLOSE, evaluateQuizAnswer, isCloseAnswer, type CloseAnswer } from "@/lib/quiz-session";
import type { QuizQuestionWithChoices, StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { aimOf } from "./aim";
import { canRemix, type RemixSource } from "./brief";
import { askClaude } from "./claude";
import { askKarman } from "./karman";
import { makeRemix, type RemixAsk } from "./make";
import { remixReview } from "./review";
import {
  byKarman,
  dailyRemixes,
  FAILED_MOST,
  remixesForEveryone,
  type RemixInput,
} from "./settings";
import { remixStore, type KeptRemix, type RemixStore } from "./store";

export type RemixStart =
  | { state: "ready"; remixId: string }
  /** Being written, by an earlier press of the same button. */
  | { state: "making" }
  /** Ours to write: `write` takes a minute or two, and says how it ended. */
  | {
      state: "write";
      write: () => Promise<{ state: "ready"; remixId: string } | { state: "error" }>;
    }
  | { state: "off" | "closed" | "limit" | "error" };

export function sourceOf(snap: CatalogDeliverySnapshot, skill72: string): RemixSource {
  const q = snap.student;
  return {
    ...q,
    figure_svg: q.figure_svg ?? null,
    figure_spec: q.figure_spec ?? null,
    correct_answer: snap.answer.correctAnswer,
    explanation_text: snap.review.explanation_text,
    explanation_per_choice: snap.review.explanation_per_choice,
    desmos_strategy: snap.review.desmos_strategy,
    explanation_parts: snap.review.explanation_parts,
    answer_choices: q.answer_choices.map((c) => ({
      letter: c.letter,
      choice_text: c.choice_text,
      choice_table_data: c.choice_table_data ?? null,
      choice_figure_spec: c.choice_figure_spec ?? null,
    })) as RemixSource["answer_choices"],
    skill72,
  };
}

export async function startRemix(
  studentId: string,
  input: RemixInput,
  deps: { store?: RemixStore; ask?: RemixAsk; now?: Date } = {}
): Promise<RemixStart> {
  if (!(await aiOn("remix", studentId))) return { state: "off" };
  const store = deps.store ?? remixStore();
  const now = deps.now ?? new Date();
  const run = await getOwnedRun(input.runId, studentId);
  if (!run || (run.form.grading !== "instant" && !run.completedAt)) return { state: "closed" };
  const [snap, saved] = await Promise.all([
    questionOf(run, input.questionId),
    loadResponses(run.id),
  ]);
  const answered = withBlanks(run, saved).find((r) => r.questionId === input.questionId);
  if (!snap || !answered || answered.isCorrect) return { state: "closed" };

  const [tries, made] = await Promise.all([
    store.tries(studentId, input.questionId),
    store.ofSource(studentId, input.questionId, now),
  ]);
  // one they have and did not answer yet comes first
  const waiting = tries.find(
    (t) => t.answer === null && made.ready.some((r) => r.id === t.remixId)
  );
  if (waiting) return { state: "ready", remixId: waiting.remixId };
  if (made.making) return { state: "making" };

  const names = await loadSkill72OfQuestions(createAdminClient(), [input.questionId]);
  const skill = skill72IdOfName(names.get(input.questionId) ?? "");
  if (!skill) return { state: "closed" };
  const source = sourceOf(snap, skill);
  if (!canRemix(source)) return { state: "closed" };

  // then one they have never seen, written for the same mistake and as hard as they are ready for
  const last = tries.find((t) => t.answer !== null);
  const aim = aimOf(source, answered.studentAnswer, last);
  const seen = new Set(tries.map((t) => t.remixId));
  const unseen = made.ready.filter((r) => !seen.has(r.id));
  const giveOne = async (remixId: string): Promise<RemixStart> => {
    await store.give(studentId, remixId, input.questionId);
    return { state: "ready", remixId };
  };
  const fits = unseen.find((r) => r.slip === aim.slip && r.level === aim.level);
  if (fits) return giveOne(fits.id);

  // a plan that could not be read counts as Free: the lower limit, never none
  const plan = await getPlan(studentId)
    .then((p) => p.planId)
    .catch(() => "free" as const);
  const most = {
    student: dailyRemixes(plan),
    failed: FAILED_MOST,
    everyone: remixesForEveryone(process.env),
  };
  const id = await store.take(studentId, source, aim, most, now);
  if (!id) {
    // no new one today: the nearest there is costs nothing, and beats none
    const near = unseen.sort(
      (a, b) => Math.abs(a.level - aim.level) - Math.abs(b.level - aim.level)
    );
    return near[0] ? giveOne(near[0].id) : { state: "limit" };
  }
  return {
    state: "write",
    write: async () => {
      try {
        const result = await makeRemix(
          source,
          aim,
          deps.ask ?? (byKarman(process.env) ? askKarman : askClaude)
        );
        if (!result) {
          await store.fail(id);
          return { state: "error" };
        }
        await store.finish(id, result);
        await store.give(studentId, id, input.questionId);
        return { state: "ready", remixId: id };
      } catch (error) {
        console.error("[remix] could not be made:", error);
        await store.fail(id);
        return { state: "error" };
      }
    },
  };
}

const keyed = (remix: KeptRemix) =>
  ({
    ...remix.question,
    correct_answer: remix.answer,
    numeric_tolerance: null,
    ...(remix.question.answer_format === "numeric_entry"
      ? { reviewed_numeric_answers: [remix.answer, ...remix.alsoRight] }
      : {}),
  }) as unknown as QuizQuestionWithChoices;

export interface RemixToPlay {
  question: StudentQuizQuestion;
  /** What this student's choices are shuffled by, as in every quiz. */
  seed: string;
  /** Once it is answered. */
  review: StudentQuizReview | null;
}

/** The question a student was given, with its explanation only once they have answered. */
export async function openRemix(
  studentId: string,
  remixId: string,
  store: RemixStore = remixStore()
): Promise<RemixToPlay | null> {
  const [mine, remix] = await Promise.all([store.tryOf(studentId, remixId), store.read(remixId)]);
  if (!mine || !remix) return null;
  return {
    question: remix.question,
    seed: seedOf(studentId),
    review: mine.answer === null ? null : remixReview(remix, mine.answer, mine.correct === true),
  };
}

export async function answerRemix(
  studentId: string,
  remixId: string,
  answer: string,
  store: RemixStore = remixStore()
): Promise<StudentQuizReview | CloseAnswer | null> {
  const [mine, remix] = await Promise.all([store.tryOf(studentId, remixId), store.read(remixId)]);
  if (!mine || !remix) return null;
  if (mine.answer !== null) return remixReview(remix, mine.answer, mine.correct === true);
  // right, but not as the SAT takes it: nothing is kept, and the student types it again
  if (isCloseAnswer(answer, keyed(remix))) return CLOSE;
  const correct = evaluateQuizAnswer(answer, keyed(remix));
  await store.answer(studentId, remixId, answer, correct);
  return remixReview(remix, answer, correct);
}

/** Something is wrong with it: it is noted, and given to nobody else. */
export async function reportRemix(
  studentId: string,
  remixId: string,
  problem: string,
  store: RemixStore = remixStore()
): Promise<void> {
  await store.pull(studentId, remixId, problem);
}
