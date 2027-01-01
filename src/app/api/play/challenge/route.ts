// ============================================================
// POST /api/play/challenge: an answer to one of the day's two challenge questions. The
// same as the action (play-actions.ts), which checks the student and the body (Zod) itself; only the
// way in differs (src/lib/quiz/hand-in.ts says why).
// ============================================================

import { NextResponse } from "next/server";
import { actionAnswerChallenge } from "@/app/learn/play-actions";
import { fromOurPage } from "@/lib/security/our-page";

export const dynamic = "force-dynamic";

const answer = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const refused = { ok: false, error: "That did not go through. Try again." };

export async function POST(req: Request) {
  if (!fromOurPage(req)) return answer(refused, 403);
  return answer(await actionAnswerChallenge(await req.json().catch(() => null)));
}
