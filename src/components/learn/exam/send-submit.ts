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
