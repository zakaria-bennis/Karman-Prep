"use server";

import { safeAuth } from "@/lib/auth/dev-auth";
import { assertOlderAnswerPace } from "@/lib/assembler/pace-guard";
import { assertQuestionsLeft } from "@/lib/assembler/plan-gate";
import { saveInTurn } from "@/lib/assembler/plan-room";
import { PLAN_ENTITLEMENTS, difficultyRangeFor, getPlan, usesPracticeSet } from "@/lib/plans";
import { withPlanLimit } from "@/lib/assembler/plan-limit";
import { awardForAnswer } from "@/lib/quiz/points";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import {
  fetchCatalogQuestionPool,
  fetchCatalogQuestionPoolWithEvidence,
} from "@/lib/supabase/queries/catalog-question-pool";
import { loadActiveAssignment } from "@/lib/catalog-assignments/server";
import {
  createCatalogPracticeService,
  type StartCatalogPracticeInput,
} from "@/lib/catalog-practice/session";
import {
  loadCatalogQuestionEvidence,
  supabaseCatalogSessionStore,
} from "@/lib/catalog-practice/supabase-store";
import type {
  CatalogEntrySession,
  CatalogStudentSession,
} from "@/lib/catalog-practice/student-entry";
import { getSavedFor } from "@/lib/supabase/queries/quiz/saved";
import { hasTutor } from "@/lib/supabase/queries/quiz/tutor-link";
import { timedStart, timedStep } from "@/lib/perf/start-timing";

const deps = {
  fetchPool: fetchCatalogQuestionPool,
  loadEvidence: loadCatalogQuestionEvidence,
  // the pool's evidence comes with it, and a saved session reads only its own questions
  // (speed pass, 2026-12-03)
  fetchPoolWithEvidence: (
    input: { skillId: string; minimumDifficulty: number; maximumDifficulty: number },
    onlyIds?: readonly string[]
  ) => fetchCatalogQuestionPoolWithEvidence(input, "practice", { onlyIds }),
  loadOwnedAssignment: loadActiveAssignment,
  store: supabaseCatalogSessionStore,
  award: awardForAnswer,
};
const service = createCatalogPracticeService(deps);

/** Starting a session reads the pool: a core plan (Free) reads only the
 *  fixed set Free reads, at most its own top level. */
async function serviceFor(clerkId: string) {
  const plan = await getPlan(clerkId).catch(() => ({ entitlements: PLAN_ENTITLEMENTS.free }));
  const cap = difficultyRangeFor(plan).maximumDifficulty;
  const practiceSet = usesPracticeSet(plan);
  return createCatalogPracticeService({
    ...deps,
    fetchPool: (input) =>
      fetchCatalogQuestionPool(
        { ...input, maximumDifficulty: Math.min(input.maximumDifficulty, cap) },
        "practice",
        { practiceSet }
      ),
    fetchPoolWithEvidence: (input, onlyIds) =>
      fetchCatalogQuestionPoolWithEvidence(
        { ...input, maximumDifficulty: Math.min(input.maximumDifficulty, cap) },
        "practice",
        { practiceSet, onlyIds }
      ),
  });
}

async function studentId(): Promise<string> {
  const { userId } = await safeAuth();
  if (!userId || !["student", "admin"].includes((await fetchUserRole(userId)) ?? "")) {
    throw new Error("Student access required");
  }
  return userId;
}

/** The student check and the plan's pool are read at the same time; nothing touches a session
 *  until the role is known to be a student's (or an admin's). */
async function studentService() {
  const { userId } = await timedStep("auth", () => safeAuth());
  if (!userId) throw new Error("Student access required");
  const [role, service] = await Promise.all([fetchUserRole(userId), serviceFor(userId)]);
  if (!["student", "admin"].includes(role ?? "")) throw new Error("Student access required");
  return { id: userId, service };
}

/**
 * Adds what the quiz shell needs about the student (tutor link, saved markers on the questions
 * shown), read beside the session, so the first question opens with them and the browser makes no
 * second request (speed pass, 2026-12-03). Best effort: without it the shell asks on its own.
 */
async function withStudentState(
  session: Promise<CatalogStudentSession>,
  clerkId: string
): Promise<CatalogEntrySession> {
  const tutor = hasTutor(clerkId).catch(() => null);
  const shown = await session;
  if (shown.completedAt) return shown;
  const ids = shown.reviews.map((review) => review.questionId);
  if (shown.question) ids.push(shown.question.id);
  try {
    const [linked, saved] = await Promise.all([tutor, getSavedFor(clerkId, ids)]);
    return linked === null ? shown : { ...shown, student: { hasTutor: linked, saved } };
  } catch {
    return shown;
  }
}

export async function actionStartCatalogPractice(input: StartCatalogPracticeInput) {
  return timedStart("practice", async () => {
    const { id, service } = await studentService();
    return withStudentState(service.start(input, id), id);
  });
}

export async function actionResumeCatalogPractice(sessionId: string) {
  return timedStart("practice:resume", async () => {
    const { id, service } = await studentService();
    return withStudentState(service.resume(sessionId, id), id);
  });
}

export async function actionSubmitCatalogPractice(input: {
  sessionId: string;
  questionId: string;
  answer: string;
  responseTimeSeconds: number;
}) {
  return withPlanLimit(async () => {
    // the plan's count is read beside the role (speed pass, 2026-12-03); the role is still checked
    // first, and nothing is written until both pass
    const { userId } = await safeAuth();
    if (!userId) throw new Error("Student access required");
    const left = assertQuestionsLeft(userId);
    left.catch(() => undefined);
    if (!["student", "admin"].includes((await fetchUserRole(userId)) ?? ""))
      throw new Error("Student access required");
    const [access] = await Promise.all([
      left,
      assertOlderAnswerPace("catalog_practice_responses", userId),
    ]);
    return saveInTurn(userId, access, () => service.submit(input, userId));
  });
}

export async function actionCompleteCatalogPractice(sessionId: string) {
  return service.complete(sessionId, await studentId());
}
