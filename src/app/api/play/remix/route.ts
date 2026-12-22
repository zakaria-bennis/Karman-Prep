// ============================================================
// POST /api/play/remix: a new question like the one just missed (founder, 2026-12-22, src/lib/remix).
// Writing one takes a minute or two, so the answer is a stream: a blank now and then to keep the line open
// while the student goes on with their quiz, then the JSON result. A route and not a server action, since
// Next.js runs a page's actions one at a time and this would hold up every answer after it.
// Off unless QUESTION_REMIX=on.
// ============================================================

import { NextResponse } from "next/server";
import { studentId } from "@/lib/play/server/student-id";
import { startRemix } from "@/lib/remix/remix";
import { remixInput, type RemixReply } from "@/lib/remix/settings";

export const dynamic = "force-dynamic";
export const maxDuration = 600;

const HEADERS = { "Cache-Control": "private, no-store" };
const BEAT_MS = 10_000;
const answer = (body: RemixReply, status = 200) =>
  NextResponse.json(body, { status, headers: HEADERS });

export async function POST(req: Request) {
  // making one costs money, so only our own pages may ask (a form on another site sends its cookies too)
  const from = req.headers.get("origin");
  const host = req.headers.get("host") ?? new URL(req.url).host;
  if (from && from.replace(/^https?:\/\//, "") !== host) return answer({ state: "error" }, 403);
  const asked = remixInput.safeParse(await req.json().catch(() => null));
  if (!asked.success) return answer({ state: "error" }, 400);

  try {
    const student = await studentId().catch(() => null);
    if (!student) return answer({ state: "closed" }, 403);
    const started = await startRemix(student, asked.data);
    if (started.state !== "write") return answer(started);
    const { write } = started;
    const text = new TextEncoder();
    let beat: ReturnType<typeof setInterval> | undefined;
    const stream = new ReadableStream({
      async start(out) {
        out.enqueue(text.encode("\n"));
        beat = setInterval(() => {
          try {
            out.enqueue(text.encode("\n"));
          } catch {
            clearInterval(beat); // the student has gone
          }
        }, BEAT_MS);
        const reply = await write();
        clearInterval(beat);
        try {
          out.enqueue(text.encode(JSON.stringify(reply)));
          out.close();
        } catch {
          // gone: it is kept, and given to them the next time they ask
        }
      },
      cancel() {
        clearInterval(beat);
      },
    });
    return new Response(stream, {
      headers: { ...HEADERS, "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error) {
    console.error("[remix] failed:", error);
    return answer({ state: "error" }, 500);
  }
}
