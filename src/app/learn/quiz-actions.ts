"use server";

// ============================================================
// Server Actions — Quiz engine
// Called from the QuizContext / QuizEngine client components.
// ============================================================

import { safeAuth } from "@/lib/auth/dev-auth";
import { assertOlderAnswerPace } from "@/lib/assembler/pace-guard";
import { assertQuestionsLeft, loadQuizAccess, type QuizAccess } from "@/lib/assembler/plan-gate";
import { fitting, idsThatFit, saveInTurn } from "@/lib/assembler/plan-room";
import { withPlanLimit, type PlanLimitResult } from "@/lib/assembler/plan-limit";
import { awardForAnswer } from "@/lib/quiz/points";
import { countedQuestionIds } from "@/lib/plans";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { revalidatePath } from "next/cache";
import {
  fetchQuestionsForNode,
  createQuizAttempt,
  fetchResponsesForAttempt,
  fetchQuizAttemptForStudent,
  completeQuizAttemptAtomic,
  recordQuestionResponse,
  updateWatchPercentage,
  fetchNodeStatusBundle,
} from "@/lib/supabase/queries/quiz";
import type {
  ConfidenceBand,
  StudentQuizQuestion,
  StudentQuizReview,
  QuestionResponse,
} from "@/types/quiz";
import { toStudentQuizQuestion, toStudentQuizReview } from "@/lib/student-quiz-payload";
import {
  CLOSE,
  evaluateQuizAnswer,
  isCloseAnswer,
  prepareQuizSession,
  type CloseAnswer,
} from "@/lib/quiz-session";
import type { Subject } from "@/data/curriculum";
import {
  quizNodeIdSchema,
  quizAttemptIdSchema,
  recordQuizResponseSchema,
  completeQuizSchema,
  watchPercentageSchema,
} from "./quiz-action-schemas";

async function studentId(): Promise<string> {
  const { userId } = await safeAuth();
  if (!userId || !["student", "admin"].includes((await fetchUserRole(userId)) ?? ""))
    throw new Error("Student access required");
  return userId;
}

type LessonQuestion = Awaited<ReturnType<typeof fetchQuestionsForNode>>[number];

/** The lesson's questions the student's plan opens, by the rule every other quiz follows. One they have
 *  already answered stays, so an attempt begun on a wider plan can still be read and finished. */
function openOnPlan(
  questions: LessonQuestion[],
  access: Pick<QuizAccess, "maxDifficulty" | "practiceSet">,
  responses: readonly { question_id: string }[]
): LessonQuestion[] {
  const answered = new Set(responses.map((r) => r.question_id));
  return questions.filter(
    (q) =>
      answered.has(q.id) ||
      ((q.difficulty_level ?? 1) <= access.maxDifficulty &&
        (!access.practiceSet || (q as { practice_plan?: boolean | null }).practice_plan === true))
  );
}

/** The set's answered questions and those of the rest that `fit`. */
const keepFitting = (
  questions: LessonQuestion[],
  responses: readonly { question_id: string }[],
  fit: ReadonlySet<string>
) => questions.filter((q) => fit.has(q.id) || responses.some((r) => r.question_id === q.id));

const unanswered = (
  questions: LessonQuestion[],
  responses: readonly { question_id: string }[]
): string[] => {
  const answered = new Set(responses.map((r) => r.question_id));
  return questions
    .filter((q) => !answered.has(q.id))
    .sort((a, b) => a.display_order - b.display_order || a.id.localeCompare(b.id))
    .map((q) => q.id);
};

/** The set as a plan with a question limit holds it: no more new questions than it has left. Each new
 *  answer takes one from both, so the set stays the same from its first question to its last. */
async function withinPlan(
  userId: string,
  questions: LessonQuestion[],
  access: Pick<QuizAccess, "questionsLeft" | "freeFrom">,
  responses: readonly { question_id: string }[]
): Promise<LessonQuestion[]> {
  const fit = await idsThatFit(userId, access, unanswered(questions, responses));
  return fit ? keepFitting(questions, responses, fit) : questions;
}

/** Whether `id` is the set's next question. A page open since the plan had more or fewer questions left
 *  holds the set as it was then, so on a plan with a limit any such set may name it. */
async function isNextInSet(
  userId: string,
  questions: LessonQuestion[],
  access: Pick<QuizAccess, "questionsLeft" | "freeFrom">,
  responses: QuestionResponse[],
  id: string
): Promise<boolean> {
  const next = (set: LessonQuestion[]) => prepareQuizSession(set, responses).next?.id === id;
  if (next(questions)) return true;
  if (access.questionsLeft === null) return false;
  const counted = await countedQuestionIds(userId, access.freeFrom);
  const rest = unanswered(questions, responses);
  return rest.some((_, left) =>
    next(keepFitting(questions, responses, fitting(rest, counted, left)))
  );
}

export async function actionStartQuiz(
  nodeId: string,
  resumeAttemptId?: string
): Promise<{
  attemptId: string;
  questions: StudentQuizQuestion[];
  responses: QuestionResponse[];
  reviews: Record<string, StudentQuizReview>;
}> {
  const userId = await studentId();

  nodeId = quizNodeIdSchema.parse(nodeId);
  if (resumeAttemptId) {
    resumeAttemptId = quizAttemptIdSchema.parse(resumeAttemptId);
    const saved = await fetchQuizAttemptForStudent(resumeAttemptId, userId);
    if (!saved || saved.completed_at || saved.node_id !== nodeId) {
      throw new Error("Quiz attempt is unavailable");
    }
  }
  const [every, access] = await Promise.all([
    fetchQuestionsForNode(nodeId),
    loadQuizAccess(userId),
  ]);
  if (!resumeAttemptId && openOnPlan(every, access, []).length === 0)
    throw new Error("This node has no questions yet.");
  if (every.length === 0) throw new Error("This node has no questions yet.");

  const attempt = await createQuizAttempt(userId, nodeId);
  if (resumeAttemptId && attempt.id !== resumeAttemptId) {
    throw new Error("The saved quiz is no longer available to resume");
  }
  const responses = await fetchResponsesForAttempt(attempt.id);
  // a set not begun yet opens only while the plan has questions left; one in progress can be resumed
  if (!responses.length) await assertQuestionsLeft(userId);
  const questions = await withinPlan(
    userId,
    openOnPlan(every, access, responses),
    access,
    responses
  );
  const availableIds = new Set(questions.map((q) => q.id));
  if (responses.some((response) => !availableIds.has(response.question_id))) {
    throw new Error(
      "This quiz changed while you were away. Please contact support to reset the attempt."
    );
  }
  const byId = new Map(questions.map((question) => [question.id, question]));
  const reviews = Object.fromEntries(
    responses.map((response) => [
      response.question_id,
      toStudentQuizReview(
        byId.get(response.question_id)!,
        response.is_correct,
        response.student_answer
      ),
    ])
  );
  return {
    attemptId: attempt.id,
    questions: questions.map(toStudentQuizQuestion),
    responses,
    reviews,
  };
}

export async function actionRecordResponse(input: {
  attempt_id: string;
  question_id: string;
  /** Free-form text. Letter (A/B/C/D) for multiple-choice; numeric
   *  string (e.g. "42", "1/2") for SAT math grid-ins. */
  student_answer: string;
  response_time_seconds: number;
}): Promise<StudentQuizReview | CloseAnswer | PlanLimitResult> {
  return withPlanLimit(() => recordResponse(input));
}

async function recordResponse(input: {
  attempt_id: string;
  question_id: string;
  student_answer: string;
  response_time_seconds: number;
}): Promise<StudentQuizReview | CloseAnswer> {
  const userId = await studentId();
  input = recordQuizResponseSchema.parse(input);
  const attempt = await fetchQuizAttemptForStudent(input.attempt_id, userId);
  if (!attempt) throw new Error("Quiz attempt is unavailable");
  const [every, access, responses] = await Promise.all([
    fetchQuestionsForNode(attempt.node_id),
    loadQuizAccess(userId),
    fetchResponsesForAttempt(input.attempt_id),
  ]);
  const questions = openOnPlan(every, access, responses);
  const question = questions.find((q) => q.id === input.question_id);
  if (!question) throw new Error("Question is not in the approved node pool");
  const isNew = !responses.some((response) => response.question_id === input.question_id);
  if (isNew) {
    if (!(await isNextInSet(userId, questions, access, responses, input.question_id)))
      throw new Error("Question is not next in this quiz");
    await Promise.all([
      assertQuestionsLeft(userId),
      assertOlderAnswerPace("question_responses", userId),
    ]);
    // right, but not as the SAT takes it: nothing is kept, and the student types it again
    if (isCloseAnswer(input.student_answer, question)) return CLOSE;
  }
  const stored = await saveInTurn(userId, isNew ? access : null, () =>
    recordQuestionResponse({
      ...input,
      student_id: userId,
      is_correct: evaluateQuizAnswer(input.student_answer, question),
      difficulty_at_time: question.difficulty,
    })
  );
  const review = toStudentQuizReview(question, stored.is_correct, stored.student_answer);
  const points = await awardForAnswer({
    key: `lesson:${stored.id}`,
    clerkId: userId,
    correct: stored.is_correct,
    difficulty: question.difficulty_level,
    skillId: attempt.node_id,
  });
  return { ...review, points };
}

export async function actionCompleteQuiz(input: {
  attemptId: string;
  nodeId: string;
  subject: Subject;
}): Promise<{
  score: number;
  newStatus: string;
  confidenceBand: ConfidenceBand;
  /** The skill's band before this set, for the level-up card. */
  bandBefore: ConfidenceBand | null;
}> {
  const userId = await studentId();

  input = completeQuizSchema.parse(input);
  if (input.subject !== (input.nodeId.startsWith("ma-") ? "math" : "reading"))
    throw new Error("Subject does not match node");
  const attempt = await fetchQuizAttemptForStudent(input.attemptId, userId);
  if (!attempt || attempt.node_id !== input.nodeId) throw new Error("Quiz attempt is unavailable");
  if (attempt.completed_at) {
    const completed = await completeQuizAttemptAtomic(input.attemptId, userId, input.nodeId, {
      expectedCount: 1,
      adaptive_path: [],
    });
    revalidatePath(`/learn/${input.subject}`);
    return { ...completed, bandBefore: completed.confidenceBand };
  }
  const [every, access, responses] = await Promise.all([
    fetchQuestionsForNode(input.nodeId),
    loadQuizAccess(userId),
    fetchResponsesForAttempt(input.attemptId),
  ]);
  const questions = await withinPlan(
    userId,
    openOnPlan(every, access, responses),
    access,
    responses
  );
  const plan = prepareQuizSession(questions, responses);
  if (plan.targetLength === 0 || plan.responses.length < plan.targetLength) {
    throw new Error("Quiz is not complete yet");
  }
  const bandBefore = (await fetchNodeStatusBundle(userId, input.nodeId)).confidence_band;
  const result = await completeQuizAttemptAtomic(input.attemptId, userId, input.nodeId, {
    expectedCount: plan.targetLength,
    adaptive_path: plan.responses.map((response, index) => ({
      question_id: response.question_id,
      difficulty: plan.answeredQuestions[index].difficulty,
      was_correct: response.is_correct,
    })),
  });

  revalidatePath(`/learn/${input.subject}`);
  return { ...result, bandBefore };
}

export async function actionUpdateWatchPercentage(nodeId: string, percentage: number) {
  const { userId } = await safeAuth();
  if (!userId) return;
  await updateWatchPercentage(
    userId,
    quizNodeIdSchema.parse(nodeId),
    watchPercentageSchema.parse(percentage)
  );
}
