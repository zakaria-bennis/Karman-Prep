// ============================================================
// POST /api/play/section: hands in a timed section of a run (a time trial's round, a level check's
// section). The same submit as the action (quiz-run-actions.ts), with its own checks (a student, Zod,
// their own run); only the way in differs (src/lib/quiz/hand-in.ts says why).
// ============================================================

import { NextResponse } from "next/server";
import { actionSubmitRunSection } from "@/app/learn/quiz-run-actions";
import { sectionSchema } from "@/lib/assembler/runs";
import { fromOurPage } from "@/lib/security/our-page";

export const dynamic = "force-dynamic";

const answer = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const refused = {
  ok: false,
  error: "We could not finish that. Your saved answers are safe. Try again.",
};

export async function POST(req: Request) {
  if (!fromOurPage(req)) return answer(refused, 403);
  const asked = sectionSchema.safeParse(await req.json().catch(() => null));
  if (!asked.success) return answer(refused, 400);
  return answer(await actionSubmitRunSection(asked.data));
}
