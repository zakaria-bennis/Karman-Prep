import "server-only";
/*
 * One question from the ask bar, from the check that it may be asked to the answer. A student may ask only
 * about a question in their own run whose explanation they can already read: answered, and in practice
 * graded as it goes or in a finished test. So the bar can never give away a question still open. The same
 * goes for a new question they were given (a remix, src/lib/remix).
 *
 * The answer is made with what is remembered of the student, and what it notices is remembered in turn.
 */
import { getPlan } from "@/lib/plans";
import { getOwnedRun, loadResponses } from "@/lib/assembler/run-store";
import { skill72IdOfName } from "@/lib/bank/skills72";
import { loadSkill72OfQuestions } from "@/lib/bank/skills72-read";
import { alertUrgent } from "@/lib/chat-assistant/alert";
import { cleanNote, tellTutor } from "@/lib/student-memory/notes";
import { keepNotes, readNotes, userIdOf } from "@/lib/student-memory/store";
import { createAdminClient } from "@/lib/supabase/server";
import { remixReview } from "@/lib/remix/review";
import { remixStore } from "@/lib/remix/store";
import { takeAsk } from "./limit";
import {
  askMessages,
  dailyAsks,
  DANGER_REPLY,
  questionAskOn,
  questionBrief,
  soundsInDanger,
  type AskInput,
} from "./model";
import { answerAsk, type AskTutor } from "./tutor";

export type AskResult =
  | {
      ok: true;
      reply: string;
      left: number;
      /** After saying it back: whether they have it. */
      gotIt?: boolean;
    }
  | { ok: false; why: "off" | "closed" | "limit" | "error" };

type Given = {
  snap: Parameters<typeof questionBrief>[0];
  answer: string;
  correct: boolean;
  /** The bank's question it is, or the one it was made from. */
  sourceId: string;
  /** Known already for a remix. */
  skill?: string;
};

/** The question, its key and this student's answer to it; null while they may not read about it. */
async function answeredBy(studentId: string, input: AskInput): Promise<Given | null> {
  if (input.remixId) {
    const store = remixStore();
    const [mine, remix] = await Promise.all([
      store.tryOf(studentId, input.remixId),
      store.read(input.remixId),
    ]);
    if (!mine || mine.answer === null || !remix) return null;
    const correct = mine.correct === true;
    return {
      snap: {
        student: remix.question,
        answer: { correctAnswer: remix.answer, numericTolerance: null },
        review: remixReview(remix, mine.answer, correct),
      } as unknown as Given["snap"],
      answer: mine.answer,
      correct,
      sourceId: remix.sourceId,
      skill: remix.skill72,
    };
  }
  const run = input.runId ? await getOwnedRun(input.runId, studentId) : null;
  if (!run || (run.form.grading !== "instant" && !run.completedAt)) return null;
  const snap = run.snapshots.find((s) => s.student?.id === input.questionId);
  const answered = (await loadResponses(run.id)).find((r) => r.questionId === input.questionId);
  if (!snap || !answered) return null;
  return {
    snap,
    answer: answered.studentAnswer,
    correct: answered.isCorrect,
    sourceId: input.questionId,
  };
}

/** The skill the question is on and the student's notes. Neither is ever a reason not to answer. */
async function memoryOf(studentId: string, { sourceId: questionId, skill }: Given) {
  const [skillId, userId] = await Promise.all([
    skill ??
      loadSkill72OfQuestions(createAdminClient(), [questionId])
        .then((names) => skill72IdOfName(names.get(questionId) ?? "") ?? null)
        .catch(() => null),
    userIdOf(studentId).catch(() => null),
  ]);
  return { skillId, userId, notes: userId ? await readNotes(userId) : [] };
}

export async function askAboutQuestion(
  studentId: string,
  input: AskInput,
  ask?: AskTutor
): Promise<AskResult> {
  if (!questionAskOn(process.env)) return { ok: false, why: "off" };
  const given = await answeredBy(studentId, input);
  if (!given) return { ok: false, why: "closed" };

  const memory = memoryOf(studentId, given);
  // a plan that could not be read counts as Free: the lower limit, never none
  const plan = await getPlan(studentId)
    .then((p) => p.planId)
    .catch(() => "free" as const);
  const taken = await takeAsk(studentId, dailyAsks(plan));
  if (!taken.ok) return { ok: false, why: taken.why };

  const { skillId, userId, notes } = await memory;
  const said = await answerAsk(
    questionBrief(given.snap, { answer: given.answer, correct: given.correct }, input.seed),
    askMessages(input),
    tellTutor(
      notes.filter((n) => n.kind !== "taught"),
      skillId
    ),
    ask
  );
  const answer =
    said ??
    (soundsInDanger(input.question) ? { reply: DANGER_REPLY, urgent: true, noticed: null } : null);
  if (!answer) {
    await taken.giveBack();
    return { ok: false, why: "error" };
  }
  if (answer.urgent)
    await alertUrgent([
      "A student wrote something in the ask bar under a practice question, and the assistant judged that a person should be told at once.",
      "",
      `Student account: ${studentId}`,
      "What they wrote is not stored or copied here. The assistant told them to call or text 988, or 911 in an emergency, and to tell a trusted adult.",
    ]);
  const note = answer.noticed && !answer.urgent ? cleanNote(answer.noticed.note) : null;
  if (note && skillId && userId)
    await keepNotes(userId, input.how === "back" ? "say-back" : "ask", given.sourceId, [
      { skillId, kind: answer.noticed!.kind, note },
    ]).catch((e: Error) => console.error("[question-ask] a note was not kept:", e.message));
  return {
    ok: true,
    reply: answer.reply,
    left: taken.left,
    ...(input.how === "back" ? { gotIt: said?.got_it === true } : {}),
  };
}
