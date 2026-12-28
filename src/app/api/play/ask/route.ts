// ============================================================
// POST /api/play/ask: one typed question about the question on screen, and the tutor's answer
// (src/lib/question-ask). Switched at /admin/ai. Spoken ones go to /api/play/talk.
// A route and not a server action: Next.js runs a page's actions one at a time, so an answer that takes
// half a minute held up the student's next Submit for as long (found December 27, 2026).
// ============================================================
import { NextResponse } from "next/server";
import { studentId } from "@/lib/play/server/student-id";
import { askAboutQuestion, type AskResult } from "@/lib/question-ask/ask";
import { askInput } from "@/lib/question-ask/model";
import { fromOurPage } from "@/lib/security/our-page";
import { withinLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const answer = (body: AskResult, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(req: Request) {
  if (!fromOurPage(req)) return answer({ ok: false, why: "error" }, 403);
  try {
    const student = await studentId().catch(() => null);
    if (!student) return answer({ ok: false, why: "closed" }, 403);
    if (!(await withinLimit("ai", student))) return answer({ ok: false, why: "error" }, 429);
    const asked = askInput.safeParse(await req.json().catch(() => null));
    if (!asked.success) return answer({ ok: false, why: "error" }, 400);
    return answer(await askAboutQuestion(student, asked.data));
  } catch (error) {
    // the error is named, never quoted: it may hold what the student wrote
    console.error("[question-ask] failed:", error instanceof Error ? error.name : "unknown");
    return answer({ ok: false, why: "error" }, 500);
  }
}
