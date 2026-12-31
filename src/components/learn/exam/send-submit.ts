// An exam module's submit, through POST /api/play/exam and not as a server action: Next.js runs a page's
// actions one at a time, so on a stalled connection a submit sent again would wait behind the one that
// never answers. Throws when no answer came back; `signal` ends one that takes too long (ExamModule.tsx).
import type { ExamActionResult } from "@/app/learn/exam-actions";
import type { SittingView } from "@/lib/exams/service";

/** Karman answered and did not take the submit; the message is its own sentence, for the student. */
export class SubmitRefused extends Error {}

export async function sendSubmit(
  body: { sittingId: string; module: string; answers: unknown; timeUp: boolean },
  signal: AbortSignal
): Promise<ExamActionResult<SittingView>> {
  const res = await fetch("/api/play/exam", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(body),
    signal,
  });
  return (await res.json()) as ExamActionResult<SittingView>;
}

/** What a browser lets a page still send once it is closed (64 KB), with room for the rest of the request. */
const KEEPALIVE_MOST = 60_000;

/** The answers of a module whose page is going away. Nothing waits for it. The path of picks is left out
 *  where it would not fit: the answers matter more, and the server keeps the path it has. */
export function saveLeaving(body: { sittingId: string; module: string; answers: object[] }): void {
  const whole = JSON.stringify({ ...body, save: true });
  const answers = body.answers.map((a) => ({ ...a, path: undefined }));
  fetch("/api/play/exam", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body:
      new Blob([whole]).size < KEEPALIVE_MOST
        ? whole
        : JSON.stringify({ ...body, answers, save: true }),
    keepalive: true,
  }).catch(() => undefined);
}
