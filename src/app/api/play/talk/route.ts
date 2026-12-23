// ============================================================
// Talking to the tutor under an explanation (src/lib/voice). Off unless QUESTION_VOICE=on.
//   POST       the student's recording and which question it is about; answers with what was heard and
//              the reply, as text
//   PUT        a reply's id; answers with its sound, once
// A route and not a server action: Next.js runs a page's actions one at a time, and this would hold up
// the answers after it. The recording is read, and never kept.
// ============================================================
import { NextResponse } from "next/server";
import { z } from "zod";
import { studentId } from "@/lib/play/server/student-id";
import { askInput } from "@/lib/question-ask/model";
import { withinLimit } from "@/lib/security/rate-limit";
import { MOST_BYTES, wavSeconds } from "@/lib/voice/settings";
import { sayReply, talk, type TalkResult } from "@/lib/voice/talk";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const HEADERS = { "Cache-Control": "private, no-store" };
const answer = (body: TalkResult, status = 200) =>
  NextResponse.json(body, { status, headers: HEADERS });
const nothing = (status: number) => new NextResponse(null, { status, headers: HEADERS });
const about = askInput.omit({ question: true });

/** Each turn costs money, so only our own pages may ask (a form on another site sends its cookies too). */
function ours(req: Request): boolean {
  const from = req.headers.get("origin");
  const host = req.headers.get("host") ?? new URL(req.url).host;
  return !from || from.replace(/^https?:\/\//, "") === host;
}

export async function POST(req: Request) {
  if (!ours(req)) return answer({ ok: false, why: "error" }, 403);
  // a sound larger than one turn is refused before it is read
  if (Number(req.headers.get("content-length") ?? 0) > MOST_BYTES + 20_000)
    return answer({ ok: false, why: "error" }, 413);
  try {
    const student = await studentId().catch(() => null);
    if (!student) return answer({ ok: false, why: "closed" }, 403);
    if (!(await withinLimit("ai", student))) return answer({ ok: false, why: "error" }, 429);
    const form = await req.formData().catch(() => null);
    const sound = form?.get("sound");
    const said = z
      .string()
      .max(20_000)
      .transform((t, ctx) => {
        try {
          return JSON.parse(t) as unknown;
        } catch {
          ctx.addIssue({ code: "custom", message: "not JSON" });
          return z.NEVER;
        }
      })
      .pipe(about)
      .safeParse(form?.get("about"));
    if (!said.success || !(sound instanceof Blob) || sound.size > MOST_BYTES)
      return answer({ ok: false, why: "error" }, 400);
    const wav = new Uint8Array(await sound.arrayBuffer());
    const seconds = wavSeconds(wav);
    if (seconds === null) return answer({ ok: false, why: "error" }, 400);
    return answer(await talk(student, said.data, { wav, seconds }));
  } catch (error) {
    console.error("[voice] a turn failed:", error instanceof Error ? error.message : error);
    return answer({ ok: false, why: "error" }, 500);
  }
}

export async function PUT(req: Request) {
  if (!ours(req)) return nothing(403);
  const id = z.object({ say: z.string().uuid() }).safeParse(await req.json().catch(() => null));
  if (!id.success) return nothing(400);
  try {
    const student = await studentId().catch(() => null);
    if (!student) return nothing(403);
    const sound = await sayReply(student, id.data.say);
    if (!sound) return nothing(404);
    return new NextResponse(sound, { headers: { ...HEADERS, "Content-Type": "audio/mpeg" } });
  } catch (error) {
    console.error("[voice] a reply was not read out:", error instanceof Error ? error.name : "");
    return nothing(500);
  }
}
