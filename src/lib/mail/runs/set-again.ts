import "server-only";
/* Canceled, and set again at the same time: the family still has that session, so they hear no cancel of it, whichever
 * email goes first. */
import type { UntypedAdmin } from "@/lib/school/db";
import { rows, slices } from "./kit";

export interface Slot {
  tutor_user_id: string;
  student_user_id: string;
  starts_at: string;
}
export const startKey = (s: Slot) =>
  `${s.tutor_user_id} ${s.student_user_id} ${Date.parse(s.starts_at)}`;

/** Which of these times (startKey) the student has a session at with that tutor. */
export async function setAgain(db: UntypedAdmin, of: readonly Slot[]): Promise<Set<string>> {
  const out = new Set<string>();
  const wanted = new Set(of.map(startKey));
  const students = [...new Set(of.map((s) => s.student_user_id))];
  const starts = [...new Set(of.map((s) => s.starts_at))];
  for (const who of slices(students))
    for (const part of slices(starts))
      for (const r of await rows<Slot>(
        db
          .from("tutor_own_sessions")
          .select("tutor_user_id, student_user_id, starts_at")
          .in("student_user_id", who)
          .in("starts_at", part)
          .is("canceled_at", null)
      ))
        if (wanted.has(startKey(r))) out.add(startKey(r));
  return out;
}
