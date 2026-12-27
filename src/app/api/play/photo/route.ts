// ============================================================
// The code a student's computer shows, for a photo of their paper work taken with their phone
// (src/lib/quiz/check-work/by-phone.ts). Switched at /admin/ai with the rest of Check my work.
//   POST          which question it is for; answers with a new code
//   GET  ?id=     what the phone has done with it so far, and what was found once there is something
// ============================================================
import { NextResponse } from "next/server";
import { z } from "zod";
import { studentId } from "@/lib/play/server/student-id";
import { lookAt, openCode, phoneInput } from "@/lib/quiz/check-work/by-phone";
import { withinLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "private, no-store" };
const nothing = (status: number) => new NextResponse(null, { status, headers: HEADERS });
/** The error is named, never quoted: it may hold what the student wrote. */
const failed = (error: unknown) => {
  console.error("[photo-code]", error instanceof Error ? error.name : "unknown");
  return nothing(500);
};

export async function POST(req: Request) {
  try {
    const student = await studentId().catch(() => null);
    if (!student) return nothing(403);
    if (!(await withinLimit("ai", student))) return nothing(429);
    const about = phoneInput.safeParse(await req.json().catch(() => null));
    if (!about.success) return nothing(400);
    const opened = await openCode(student, about.data);
    return opened ? NextResponse.json(opened, { headers: HEADERS }) : nothing(403);
  } catch (error) {
    return failed(error);
  }
}

export async function GET(req: Request) {
  try {
    const student = await studentId().catch(() => null);
    if (!student) return nothing(403);
    const id = z.string().uuid().safeParse(new URL(req.url).searchParams.get("id"));
    if (!id.success) return nothing(400);
    return NextResponse.json(await lookAt(student, id.data), { headers: HEADERS });
  } catch (error) {
    return failed(error);
  }
}
