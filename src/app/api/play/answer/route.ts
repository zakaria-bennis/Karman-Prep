// ============================================================
// POST /api/play/answer: the answer of a question graded at once (a skill set, the Daily 10, Endless). The
// same as the action (quiz-run-actions.ts), with its own checks (a student, Zod, their own run); only the
// way in differs (src/lib/quiz/hand-in.ts says why).
// ============================================================

import { NextResponse } from "next/server";
import { actionAnswerRunQuestion } from "@/app/learn/quiz-run-actions";
import { answerSchema } from "@/lib/assembler/runs";
import { nearLimitSchema } from "@/lib/quiz/near-limit";
import { fromOurPage } from "@/lib/security/our-page";

export const dynamic = "force-dynamic";

const answer = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const refused = { ok: false, error: "That did not go through. Try again." };

export async function POST(req: Request) {
  if (!fromOurPage(req)) return answer(refused, 403);
  const asked = answerSchema.and(nearLimitSchema).safeParse(await req.json().catch(() => null));
  if (!asked.success) return answer(refused, 400);
  return answer(await actionAnswerRunQuestion(asked.data));
}
