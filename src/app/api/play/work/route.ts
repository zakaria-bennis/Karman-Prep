// ============================================================
// POST /api/play/work: "Check my work" in an explanation (src/lib/quiz/check-work/work.ts). Switched at
// /admin/ai. A route and not a server action, for the reason in ../ask/route.ts: reading a page of
// handwriting may take most of a minute. The picture is read once and never kept.
// ============================================================
import { NextResponse } from "next/server";
import { studentId } from "@/lib/play/server/student-id";
import { checkStudentWork, workInput, type WorkResult } from "@/lib/quiz/check-work/work";
import { fromOurPage } from "@/lib/security/our-page";
import { withinLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** The largest picture workInput takes, and the lines beside it. */
const MOST_BYTES = 1_000_000;
const answer = (body: WorkResult, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(req: Request) {
  if (!fromOurPage(req)) return answer({ ok: false, why: "error" }, 403);
  // refused before it is read
  if (Number(req.headers.get("content-length") ?? 0) > MOST_BYTES)
    return answer({ ok: false, why: "error" }, 413);
  try {
    const student = await studentId().catch(() => null);
    if (!student) return answer({ ok: false, why: "closed" }, 403);
    if (!(await withinLimit("ai", student))) return answer({ ok: false, why: "error" }, 429);
    const work = workInput.safeParse(await req.json().catch(() => null));
    if (!work.success) return answer({ ok: false, why: "error" }, 400);
    return answer(await checkStudentWork(student, work.data));
  } catch (error) {
    // the error is named, never quoted: it may hold what the student wrote
    console.error("[check-work] failed:", error instanceof Error ? error.name : "unknown");
    return answer({ ok: false, why: "error" }, 500);
  }
}
