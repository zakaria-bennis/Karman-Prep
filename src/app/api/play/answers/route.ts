// ============================================================
// POST /api/play/answers: keeps a timed section's answers as they are given (reliability A10,
// 2026-12-22; src/lib/quiz/kept-answers.ts sends them, src/lib/assembler/run-picks.ts keeps them).
// Nothing is graded and nothing about the answer comes back. Not an action: Next.js runs a page's
// actions one at a time, so a save would hold up the submit behind it.
// ============================================================

import { NextResponse } from "next/server";
import { picksSchema, savePicks } from "@/lib/assembler/run-picks";
import { studentId } from "@/lib/play/server/student-id";

export const dynamic = "force-dynamic";

const answer = (ok: boolean, status: number) =>
  NextResponse.json({ ok }, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(req: Request) {
  // only our own pages may save (a form on another site sends its cookies too)
  const from = req.headers.get("origin");
  const host = req.headers.get("host") ?? new URL(req.url).host;
  if (from && from.replace(/^https?:\/\//, "") !== host) return answer(false, 403);
  const asked = picksSchema.safeParse(await req.json().catch(() => null));
  if (!asked.success) return answer(false, 400);
  const id = await studentId().catch(() => null);
  // signed out for a moment: the browser sends it again
  if (!id) return answer(false, 401);
  try {
    const kept = await savePicks(id, asked.data);
    // its Start is not here yet: sent again in a moment (425, too early)
    if (kept === "early") return answer(false, 425);
    // over, set aside or not theirs: refused, and not sent again
    return kept ? answer(true, 200) : answer(false, 409);
  } catch (error) {
    console.error("[picks]", error instanceof Error ? error.message : error);
    return answer(false, 500);
  }
}
