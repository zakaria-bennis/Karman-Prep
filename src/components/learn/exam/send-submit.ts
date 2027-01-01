// What an exam sends and asks through POST /api/play/exam and not as a server action: Next.js runs a page's
// actions one at a time, so on a stalled connection a submit sent again would wait behind the one that
// never answers. Throws when no answer came back; `signal` ends one that takes too long.
import type { ExamActionResult } from "@/app/learn/exam-actions";
import type { SittingView } from "@/lib/exams/service";

/** Karman answered and did not take the submit; the message is its own sentence, for the student. */
export class SubmitRefused extends Error {}

async function ask<T>(body: object, signal: AbortSignal): Promise<ExamActionResult<T>> {
  const res = await fetch("/api/play/exam", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(body),
    signal,
  });
  return (await res.json()) as ExamActionResult<T>;
}

export const sendSubmit = (
  body: { sittingId: string; module: string; answers: unknown; timeUp: boolean },
  signal: AbortSignal
) => ask<SittingView>(body, signal);

/** A read that has not answered by then is let go, so it can be asked again: on Wi-Fi that is connected but
 *  dead it would wait for minutes, while Math's clock runs. */
export const READ_GIVES_UP_MS = 12_000;

/** Ended once it takes too long: its answer, however late, is never used. */
async function inTime<T>(body: object): Promise<ExamActionResult<T>> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), READ_GIVES_UP_MS);
  try {
    return await ask<T>(body, stop.signal);
  } finally {
    clearTimeout(timer);
  }
}

/** Where the exam is now, with the server's clock. */
export const readExam = (form: number) => inTime<SittingView | null>({ form, read: true });

/** Ends the break early. Asked twice it is safe: the server starts Math once. */
export const endBreak = (sittingId: string) => inTime<SittingView>({ sittingId, endBreak: true });

/** Answers of a module the exam has gone on from. Karman answers "late" and keeps those given in time. */
export const sendSaved = (body: { sittingId: string; module: string; answers: object[] }) =>
  inTime<{ saved: number }>({ ...body, save: true });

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
