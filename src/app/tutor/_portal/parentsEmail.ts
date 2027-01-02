// Whether what is typed can be the parents' address, and which address a status went to.
import type { OwnSent, StudentView } from "@/lib/tutor-portal/types";

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MINUTE = 60_000;

/** The address this one went to, when it is known: only the last one used is kept, so only for the last status sent.
 *  A letter about no session has no record of its own but the parents' note. */
export function wentTo(v: Pick<StudentView, "code" | "notes">, went: OwnSent): string | null {
  if (went.how !== "karman" || !v.code?.parentEmail) return null;
  const at = Date.parse(went.at);
  const later =
    v.code.held.some((h) => h.went && Date.parse(h.went.at) > at) ||
    // its own note is kept a moment after it goes
    v.notes.some((n) => Date.parse(n.at) > at + MINUTE);
  return later ? null : v.code.parentEmail;
}
