import "server-only";
/*
 * The private chat with a class's tutor closes, both ways, when the student's Cohort is refunded (founder,
 * 2026-12-29: "No, email us"). Its messages are kept. The one place that decides it.
 *
 * It stays open for a student placed with no purchase, one who is paying, paused or in an open dispute, one
 * who bought again or was placed in a class after the refund, and with a tutor who teaches them one to one.
 * Every read here throws when it fails: the caller says "try again", never "closed" and never the messages.
 */
import { refundedSeats } from "@/lib/plans/class-seat";
import { createAdminClient } from "@/lib/supabase/server";

type Membership = { left_at: string | null; joined_at: string };

const must = <T>({ data, error }: { data: T | null; error: { message: string } | null }): T => {
  if (error) throw new Error(`the chat's class could not be read: ${error.message}`);
  return data as T;
};

/** An admin placed them in a class after their refund. */
const placedSince = (seats: Membership[], refundedAt: number) =>
  seats.some((m) => m.left_at === null && Date.parse(m.joined_at) > refundedAt);

/** Whether a refund has closed this student's chat with the tutor of their class. */
export async function classTutorChatClosed(studentUuid: string): Promise<boolean> {
  const db = createAdminClient();
  const seats = must(
    await db.from("cohort_members").select("left_at, joined_at").eq("user_id", studentUuid)
  );
  if (!seats?.length) return false;
  const who = must(
    await db.from("users").select("clerk_id").eq("id", studentUuid).maybeSingle<{
      clerk_id: string | null;
    }>()
  );
  if (!who?.clerk_id) return false;
  const at = (await refundedSeats([who.clerk_id])).get(who.clerk_id);
  return at !== undefined && !placedSince(seats, at);
}

/** Of the people this person has a private chat with, the ones a refund has closed it with, each with the
 *  refunded student's id: this person's own, or the other's when this person is the tutor. */
export async function closedChats(
  callerUuid: string,
  others: readonly string[]
): Promise<Map<string, string>> {
  const closed = new Map<string, string>();
  if (others.length === 0) return closed;
  const db = createAdminClient();
  const everyone = [...new Set([callerUuid, ...others])];
  const people = must(await db.from("users").select("id, clerk_id").in("id", everyone)) ?? [];
  const clerkIds = people.flatMap((p) => (p.clerk_id ? [p.clerk_id] : []));
  const refunds = await refundedSeats(clerkIds);
  if (refunds.size === 0) return closed;

  const students = people.filter((p) => p.clerk_id && refunds.has(p.clerk_id));
  const ids = students.map((s) => s.id);
  const [seatRows, ownRows] = await Promise.all([
    db
      .from("cohort_members")
      .select("cohort_id, user_id, left_at, joined_at")
      .in("user_id", everyone),
    db
      .from("tutor_assignments")
      .select("student_user_id, tutor_user_id")
      .in("student_user_id", ids)
      .is("ended_at", null),
  ]);
  const seats = must(seatRows) ?? [];
  const own = must(ownRows) ?? [];
  const classIds = [...new Set(seats.map((m) => m.cohort_id))];
  const classes = classIds.length
    ? (must(await db.from("cohorts").select("id, tutor_user_id").in("id", classIds)) ?? [])
    : [];

  for (const student of students) {
    const mine = seats.filter((m) => m.user_id === student.id);
    if (mine.length === 0 || placedSince(mine, refunds.get(student.clerk_id!)!)) continue;
    const inClass = new Set(mine.map((m) => m.cohort_id));
    for (const tutor of student.id === callerUuid ? others : [callerUuid]) {
      const other = student.id === callerUuid ? tutor : student.id;
      const classmate = seats.some((m) => m.user_id === tutor && inClass.has(m.cohort_id));
      const oneToOne = own.some(
        (a) => a.student_user_id === student.id && a.tutor_user_id === tutor
      );
      if (tutor === student.id || classmate || oneToOne) continue;
      if (
        classes.some((c) => inClass.has(c.id) && c.tutor_user_id === tutor) ||
        (await wroteAsClassTutor(student.id, tutor))
      )
        closed.set(other, student.id);
    }
  }
  return closed;
}

/** A tutor the class had before: their messages with the student carry the class. */
async function wroteAsClassTutor(studentUuid: string, tutorUuid: string): Promise<boolean> {
  const rows = must(
    await createAdminClient()
      .from("direct_messages")
      .select("id")
      .in("sender_id", [studentUuid, tutorUuid])
      .in("recipient_id", [studentUuid, tutorUuid])
      .not("cohort_id", "is", null)
      .limit(1)
  );
  return !!rows?.length;
}
