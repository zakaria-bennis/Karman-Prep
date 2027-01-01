import { withBlanks } from "@/lib/assembler/mistake-set-run";
import "server-only";
/*
 * One question from the ask bar, from the check that it may be asked to the answer. A student may ask only
 * about a question in their own run whose explanation they can already read: answered, and in practice
 * graded as it goes or in a finished test. So the bar can never give away a question still open. The same
 * goes for a new question they were given (a remix, src/lib/remix).
 *
 * The answer is made with what is remembered of the student, and what it notices is remembered in turn.
 */
import { withinCap } from "@/lib/ai/ledger";
import { aiOn } from "@/lib/ai/switches";
import { getPlan } from "@/lib/plans";
import { getOwnedRun, loadResponses } from "@/lib/assembler/run-store";
import { skill72IdOfName } from "@/lib/bank/skills72";
import { loadSkill72OfQuestions } from "@/lib/bank/skills72-read";
import { alertUrgent } from "@/lib/chat-assistant/alert";
import { DANGER_REPLY, soundsInDanger } from "@/lib/moderation/danger";
import { remapLetterMentions, shuffleQuestion } from "@/lib/quiz/shuffle";
import { knownOf } from "@/lib/student-memory/known";
import { cleanNote } from "@/lib/student-memory/notes";
import { keepNotes, userIdOf } from "@/lib/student-memory/store";
import { createAdminClient } from "@/lib/supabase/server";
import { remixReview } from "@/lib/remix/review";
import { remixStore } from "@/lib/remix/store";
import { takePaid } from "./limit";
import { askMessages, dailyAsks, questionBrief, type AskInput } from "./model";
import { doubted, rightThingsOn } from "./doubts";
import { namesOf } from "@/lib/ai/who";
import { answerAsk, type AskTutor } from "./tutor";

export type AskResult =
  | {
      ok: true;
      reply: string;
      left: number;
      /** After saying it back: whether they have it. */
      gotIt?: boolean;
      /** They may be in danger: nothing under this answer but the answer. */
      urgent?: true;
    }
  | { ok: false; why: "off" | "closed" | "limit" | "error" };

export type Given = {
  snap: Parameters<typeof questionBrief>[0];
  answer: string;
  correct: boolean;
  /** The bank's question it is, or the one it was made from. */
  sourceId: string;
  /** Known already for a remix. */
  skill?: string;
};

/** The question, its key and this student's answer to it; null while they may not read about it. */
export async function answeredBy(
  studentId: string,
  input: Pick<AskInput, "runId" | "remixId" | "questionId">
): Promise<Given | null> {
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
  const answered = withBlanks(run, await loadResponses(run.id)).find(
    (r) => r.questionId === input.questionId
  );
  if (!snap || !answered) return null;
  return {
    snap,
    answer: answered.studentAnswer,
    correct: answered.isCorrect,
    sourceId: input.questionId,
  };
}

/** The skill the question is on, and the student's users.id; either is null when it could not be read. */
export async function skillAndStudent(studentId: string, given: Given) {
  const { sourceId: questionId, skill } = given;
  const [skillId, userId] = await Promise.all([
    skill ??
      loadSkill72OfQuestions(createAdminClient(), [questionId])
        .then((names) => skill72IdOfName(names.get(questionId) ?? "") ?? null)
        .catch(() => null),
    userIdOf(studentId).catch(() => null),
  ]);
  return { skillId, userId };
}

/** What is known of the student, for this answer. None of it is ever a reason not to answer. */
async function memoryOf(studentId: string, input: AskInput, given: Given) {
  const questionId = given.sourceId;
  const { skillId, userId } = await skillAndStudent(studentId, given);
  const known = await knownOf({
    clerkId: studentId,
    userId,
    skillId,
    questionId: input.remixId ? null : questionId,
    runId: input.runId,
  }).catch(() => null);
  return { skillId, userId, known };
}

export const tellTeam = (studentId: string) =>
  alertUrgent(studentId, [
    "A student wrote something in the ask bar under a practice question that may mean they are in danger.",
    "",
    `Student account: ${studentId}`,
    "What they wrote is not stored or copied here. They were told to call 911 or Poison Control if they are hurt or took something, or 988, and to tell a trusted adult.",
  ]);

export async function askAboutQuestion(
  studentId: string,
  input: AskInput,
  ask?: AskTutor
): Promise<AskResult> {
  if (!(await aiOn("tutor", studentId))) return { ok: false, why: "off" };
  const given = await answeredBy(studentId, input);
  if (!given) return { ok: false, why: "closed" };

  const memory = memoryOf(studentId, input, given);
  // a plan that could not be read counts as Free: the lower limit, never none
  const plan = await getPlan(studentId)
    .then((p) => p.planId)
    .catch(() => "free" as const);
  const taken = await takePaid(studentId, dailyAsks(plan));
  if (!taken.ok) {
    // out of questions for the day, or a count that could not be read, is no answer to words like these
    if (!soundsInDanger(input.question)) return { ok: false, why: taken.why };
    await tellTeam(studentId);
    return { ok: true, reply: DANGER_REPLY, left: 0, urgent: true };
  }

  const [{ skillId, userId, known }, rightThings, names] = await Promise.all([
    memory,
    rightThingsOn(input.remixId ?? given.sourceId),
    namesOf(studentId),
  ]);
  const { map } = shuffleQuestion(given.snap.student, input.seed);
  const answered = await answerAsk(
    [
      questionBrief(given.snap, { answer: given.answer, correct: given.correct }, input.seed),
      ...rightThings.map((said) => (map ? remapLetterMentions(said, map.display) : said)),
    ].join("\n\n"),
    askMessages(input),
    known,
    ask,
    names
  );
  const said = answered === "off" ? null : answered;
  const answer =
    said ??
    (soundsInDanger(input.question) ? { reply: DANGER_REPLY, urgent: true, noticed: null } : null);
  if (!answer) {
    await taken.giveBack();
    // with a refused key, or past the day's spending, trying again would not help
    return { ok: false, why: answered !== "off" && (await withinCap()) ? "error" : "off" };
  }
  if (answer.urgent) await tellTeam(studentId);
  const note = answer.noticed && !answer.urgent ? cleanNote(answer.noticed.note) : null;
  // while an answer on this question is doubted, nothing more is concluded from it
  if (note && skillId && userId && !(await doubted(studentId, given.sourceId)))
    await keepNotes(userId, input.how === "back" ? "say-back" : "ask", given.sourceId, [
      { skillId, kind: answer.noticed!.kind, note },
    ]).catch((e: Error) => console.error("[question-ask] a note was not kept:", e.message));
  return {
    ok: true,
    reply: answer.reply,
    left: taken.left,
    ...(input.how === "back" ? { gotIt: said?.got_it === true } : {}),
    ...(answer.urgent ? { urgent: true as const } : {}),
  };
}
