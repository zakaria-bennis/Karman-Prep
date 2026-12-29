"use server";

import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { canTutorAccessStudent } from "@/lib/auth/tutor-access";
import { fetchCatalogQuestionPool } from "@/lib/supabase/queries/catalog-question-pool";
import { catalogPoolInputSchema } from "@/lib/question-bank/catalog-question-scope";
import { toStudentQuizQuestion } from "@/lib/student-quiz-payload";
import { difficultyRangeFor, getPlan, usesPracticeSet } from "@/lib/plans";
import { timedStart, timedStep } from "@/lib/perf/start-timing";
import {
  PREVIEW_FIRST,
  previewSlice,
  type CatalogPreviewPage,
} from "@/lib/catalog-practice/preview";
import { withinLimit } from "@/lib/security/rate-limit";

/** The practice page's preview, a few questions at a time (src/lib/catalog-practice/preview.ts):
 *  the questions from position `from` and the pool's size. The student's plan decides the pool on the server (src/lib/plans): a core plan (Free)
 *  sees the fixed set, levels 1 to 6, and never level 7, even for a skill with nothing below it (founder, 2026-11-29); Pro and up see
 *  every question. A plan with a question limit previews the skill's opening few and no others; the page
 *  is told so (`open`). Only the questions sent are turned into student payloads. */
export async function actionCatalogPracticePreview(
  input: unknown,
  from: unknown = 0
): Promise<CatalogPreviewPage> {
  const start = z.number().int().min(0).max(100_000).parse(from);
  return timedStart("practice_preview", async () => {
    const { pool, limited } = await practicePool(input);
    const { items, total } = previewSlice(pool, start);
    const shown = limited && start > 0 ? [] : items;
    return {
      questions: shown.map(toStudentQuizQuestion),
      total,
      from: start,
      ...(limited ? { open: PREVIEW_FIRST } : {}),
    };
  });
}

async function practicePool(
  input: unknown
): Promise<{ pool: Awaited<ReturnType<typeof fetchCatalogQuestionPool>>; limited: boolean }> {
  const { userId } = await timedStep("auth", () => safeAuth());
  const [role, paced] = userId
    ? await Promise.all([fetchUserRole(userId), withinLimit("ai", `preview:${userId}`)])
    : [null, true];
  if (!userId || !["student", "admin"].includes(role ?? "")) {
    throw new Error("Student access required");
  }
  if (!paced) throw new Error("Too many previews in a minute");
  const scope = catalogPoolInputSchema.parse(input);
  if (role === "admin") return { pool: await fetchCatalogQuestionPool(scope), limited: false };

  const plan = await getPlan(userId);
  const cap = difficultyRangeFor(plan).maximumDifficulty;
  const practiceSet = usesPracticeSet(plan);
  const limited = plan.entitlements.questionLimit !== null;
  if (scope.minimumDifficulty > cap) return { pool: [], limited };
  // with a question limit it is the skill's own preview, as its page shows it, whatever levels are asked
  const levels = limited
    ? { minimumDifficulty: 1, maximumDifficulty: cap }
    : { maximumDifficulty: Math.min(scope.maximumDifficulty, cap) };
  const pool = await fetchCatalogQuestionPool({ ...scope, ...levels }, "practice", { practiceSet });
  return { pool, limited };
}

/** Preview only; creates no assignment, email or learner record. */
export async function actionCatalogAssignmentPool(input: unknown) {
  const { userId } = await safeAuth();
  const parsed = z
    .object({
      studentId: z.string().trim().min(1).max(200),
      scope: catalogPoolInputSchema,
    })
    .strict()
    .parse(input);
  if (!userId || !(await canTutorAccessStudent(userId, parsed.studentId))) {
    throw new Error("Assigned tutor access required");
  }
  return (await fetchCatalogQuestionPool(parsed.scope)).map(toStudentQuizQuestion);
}
