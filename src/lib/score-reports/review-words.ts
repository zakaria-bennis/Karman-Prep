// The admin's words after a verdict on a score report (ReportVerdict.tsx). Admin-only words.

/** What the admin's verdict did to the guarantee's start (migration 20261208230000, review_report):
 *  real saves the start when none is live, "already" when one is (isStart: it is this report), "none"
 *  with why; fake reports whether this report is the live start (it stays until voided). */
export interface ReviewOutcome {
  ok: boolean;
  start?: "set" | "already" | "none";
  why?: "no_total" | "voided" | "after" | "changed";
  score?: number;
  isStart?: boolean;
}

/** Why nothing was saved, in the admin's words. */
export function failedFor(r: ReviewOutcome): string {
  return r.why === "changed"
    ? "Nothing was saved: the numbers on this report changed. Reload and look again."
    : "It could not be saved. Nothing was changed.";
}

/** What the verdict did, in the admin's words: whether a guarantee start was set, and if not, why. */
export function saidFor(verdict: "real" | "fake", r: ReviewOutcome): string {
  if (verdict === "fake")
    return r.isStart
      ? "Marked fake. This report is the student's guarantee start. To remove it, press Void the start on the student's page."
      : "Marked fake.";
  if (r.start === "set") return `Marked real. Guarantee start set at ${r.score}.`;
  if (r.start === "already")
    return r.isStart
      ? "Marked real. This report is already the guarantee start."
      : "Marked real. The guarantee start was already set from another exam or report. It stays.";
  if (r.why === "no_total")
    return "Marked real. No start set: the report has no total. Set one on the student's page.";
  if (r.why === "voided")
    return "Marked real. No start set: this student's start was voided. Set one on their page.";
  return "Marked real.";
}
