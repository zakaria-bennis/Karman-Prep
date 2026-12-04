// What an autosave's answer means for the exam screen (data audit, 2026-12-04). The module saves on a
// timer and retries a save that throws (ExamModule.tsx). The save action never throws: it answers
// { ok: false } instead, so a failed save was taken as done and its answers waited for the next
// change, or were lost if the student left. An unexpected failure now counts as one to retry.
import type { ExamActionResult } from "@/app/learn/exam-actions";

export type SaveOutcome = "saved" | "late" | "retry" | "refused";

export function saveOutcome(res: ExamActionResult<unknown>): SaveOutcome {
  if (res.ok) return "saved";
  // time ran out on the server: the screen moves on with what it kept
  if (res.kind === "late") return "late";
  // an exam error with a kind (closed, missing, ...) will answer the same way again
  if (res.kind) return "refused";
  // no kind: the database or the connection failed; the answers are still on the screen
  return "retry";
}
