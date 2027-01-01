import "server-only";
/*
 * The private chat with a class's tutor closes, both ways, when the student's Cohort is refunded (founder,
 * 2026-12-29: "No, email us"). Its messages are kept. The one place that decides it.
 *
 * It stays open for a student placed with no purchase, one who is paying, paused or in an open dispute, one
 * who bought again or was placed in a class after the refund, and with a tutor who teaches them one to one.
 * What cannot be read is never "closed" and never shows the messages: the caller says "try again". In a list
 * one student's purchase that cannot be read holds back that one chat only (closedAmong).
 */
import { readByIds } from "@/lib/db/read-all";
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
export const classTutorChatClosed = async (studentUuid: string): Promise<boolean> =>
  (await refundedChatOf(studentUuid)) === "closed";

/** What became of the chat with the tutor of a class after a refund: closed, or open again for one placed in a
 *  class since. Null with no refund or no class. */
export async function refundedChatOf(studentUuid: string): Promise<"closed" | "open" | null> {
  const db = createAdminClient();
  const seats = must(
    await db.from("cohort_members").select("left_at, joined_at").eq("user_id", studentUuid)
  );
  if (!seats?.length) return null;
  const who = must(
    await db.from("users").select("clerk_id").eq("id", studentUuid).maybeSingle<{
      clerk_id: string | null;
    }>()
  );
  if (!who?.clerk_id) return null;
  const at = (await refundedSeats([who.clerk_id])).get(who.clerk_id);
  if (at === "unread") throw new Error("the student's purchase could not be read");
  if (at === undefined) return null;
  return placedSince(seats, at) ? "open" : "closed";
}

/** Of the people this person has a private chat with, the ones a refund has closed it with, each with the
 *  refunded student's id: this person's own, or the other's when this person is the tutor. Throws when any
 *  of them cannot be decided. */
export async function closedChats(
  callerUuid: string,
  others: readonly string[]
): Promise<Map<string, string>> {
  const { closed, unread } = await closedAmong(callerUuid, others);
  if (unread.size > 0) throw new Error("the student's purchase could not be read");
  return closed;
}

/** The same for a whole list: `unread` holds the ones whose own purchase could not be read, and the rest are
 *  decided. Only a student and a tutor of their class are asked about, never classmates, nor a student and
 *  their own one to one tutor. */
export async function closedAmong(
  callerUuid: string,
  others: readonly string[]
): Promise<{ closed: Map<string, string>; unread: Set<string> }> {
  const closed = new Map<string, string>();
  const unread = new Set<string>();
  if (others.length === 0) return { closed, unread };
  const db = createAdminClient();
  const everyone = [...new Set([callerUuid, ...others])];
  // a hundred at a time: a tutor of a few full classes writes with more people than one read can name
  const [seats, own] = await Promise.all([
    readByIds(
      everyone,
      async (some) =>
        must(
          await db
            .from("cohort_members")
            .select("cohort_id, user_id, left_at, joined_at")
            .in("user_id", some)
        ) ?? []
    ),
    readByIds(
      everyone,
      async (some) =>
        must(
          await db
            .from("tutor_assignments")
            .select("student_user_id, tutor_user_id")
            .in("student_user_id", some)
            .is("ended_at", null)
        ) ?? []
    ),
  ]);
  const classesOf = (id: string) => seats.filter((m) => m.user_id === id).map((m) => m.cohort_id);

  // who may be a student and the tutor of their class: one is in a class, and the other never was in it
  const pairs = others.flatMap((other) =>
    [
      { other, student: callerUuid, tutor: other },
      { other, student: other, tutor: callerUuid },
    ].filter(({ student, tutor }) => {
      const mine = classesOf(student);
      return (
        student !== tutor &&
        mine.length > 0 &&
        !classesOf(tutor).some((id) => mine.includes(id)) &&
        !own.some((a) => a.student_user_id === student && a.tutor_user_id === tutor)
      );
    })
  );
  if (pairs.length === 0) return { closed, unread };

  const students = [...new Set(pairs.map((p) => p.student))];
  const people = await readByIds(
    students,
    async (some) => must(await db.from("users").select("id, clerk_id").in("id", some)) ?? []
  );
  const clerkOf = new Map(people.flatMap((p) => (p.clerk_id ? [[p.id, p.clerk_id]] : [])));
  const refunds = await refundedSeats([...clerkOf.values()]);
  if (refunds.size === 0) return { closed, unread };

  const classIds = [...new Set(students.flatMap(classesOf))];
  const classes = await readByIds(
    classIds,
    async (some) => must(await db.from("cohorts").select("id, tutor_user_id").in("id", some)) ?? []
  );
  // each pair is decided on its own, all beside one another; kept in the order they were asked
  const found = await Promise.all(
    pairs.map(async ({ student, tutor }) => {
      const at = refunds.get(clerkOf.get(student) ?? "");
      const mine = seats.filter((m) => m.user_id === student);
      if (at === undefined || (at !== "unread" && placedSince(mine, at))) return null;
      const theirs =
        mine.some((m) => classes.some((c) => c.id === m.cohort_id && c.tutor_user_id === tutor)) ||
        (await wroteAsClassTutor(student, tutor));
      return theirs ? at : null;
    })
  );
  pairs.forEach(({ other, student }, i) => {
    if (found[i] === "unread") unread.add(other);
    else if (found[i] !== null) closed.set(other, student);
  });
  return { closed, unread };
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
