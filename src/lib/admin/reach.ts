// Whether students get a question, said with the same words on every admin page.
import { PUBLISHABLE } from "@/lib/play/in-bank";

/** What a question that no student gets is called, whatever the reason: not published, held back, or generated while
 *  generated questions are switched off. */
export const NO_STUDENT = "No student gets it";

/** `servable` is the database's own answer for a generated question (migration 20261202030000). The rest is the rule
 *  practice and lessons read by: accepted, published, and not kept for an exam. */
export function reachOf(q: {
  archived_at?: string | null;
  is_live?: boolean | null;
  servable?: boolean | null;
  publish_status?: string | null;
  pool?: string | null;
}): string {
  if (q.archived_at) return "Archived";
  if (!q.is_live || q.servable === false || !PUBLISHABLE.includes(q.publish_status ?? ""))
    return NO_STUDENT;
  return q.pool === "practice" ? "Live for practice" : "Held for exams";
}

/** How an import left a question. Here, and not with the lists: those carry every skill's name along. */
export const STATUS_WORD = { ok: "Accepted", needs_review: "Needs review" } as const;
