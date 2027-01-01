// ============================================================
// GET /api/tutor/student?student=<clerk id>: one student's page in the tutor portal.
//   &words=1   with the words of the questions they missed, which only session mode shows
// A route and not a server action: Next.js runs a page's actions one at a time, so a page that is slow to
// open held up every save in the portal for as long.
// ============================================================
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import type { Done } from "@/app/tutor/_portal/actions";
import { tutorCaller } from "@/lib/tutor-portal/access";
import { whyNot } from "@/lib/tutor-portal/code-student";
import { loadStudentView } from "@/lib/tutor-portal/student";
import type { StudentView } from "@/lib/tutor-portal/types";

export const dynamic = "force-dynamic";

const query = z.object({
  student: z.string().min(1).max(64),
  words: z.literal("1").optional(),
});
const answer = (body: Done<StudentView>, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET(req: NextRequest) {
  const asked = query.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!asked.success) return answer({ ok: false, error: "That student wasn't found." }, 400);
  try {
    const caller = await tutorCaller();
    if (!caller) return answer({ ok: false, error: "Sign in as a tutor to see this." }, 401);
    const { student, words } = asked.data;
    const no = await whyNot(caller, student);
    if (no) return answer({ ok: false, error: no });
    const view = await loadStudentView(caller, student, undefined, { words: !!words });
    return view
      ? answer({ ok: true, value: view })
      : answer({ ok: false, error: "That student wasn't found." });
  } catch (error) {
    console.error("[tutor] a student's page failed:", error instanceof Error ? error.name : "");
    return answer({ ok: false, error: "That didn't work. Try again in a moment." }, 500);
  }
}
