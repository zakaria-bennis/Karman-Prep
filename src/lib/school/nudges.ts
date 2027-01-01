import "server-only";
/*
 * A teacher's nudge, to one student or to everyone who has gone quiet in a school of thousands. Each class is
 * claimed in the database, the emails go out together (email.ts), and a claim whose email did not go is given
 * back. The caller has checked the classes.
 */
import { readByIds } from "@/lib/db/read-all";
import type { SchoolContext } from "./access";
import { untypedAdmin } from "./db";
import { sendNudges } from "./email";

export interface NudgeTo {
  classId: string;
  seatIds: string[];
}

export interface Nudged {
  /** Students asked for who sit in these classes. */
  found: number;
  /** Whose email went out, who had one in the last 20 hours, and who could not be reached. */
  reached: number;
  already: number;
  missed: number;
  /** The database could not claim anyone. */
  failed: boolean;
}

/** Classes claimed at once. */
const TOGETHER = 6;

type Seat = { id: string; class_id: string; student_user_id: string; student: unknown };

const emailOf = ({ student }: Seat): string | null =>
  ((Array.isArray(student) ? student[0] : student) as { email: string | null } | null)?.email ??
  null;

export async function nudgeAll(
  ctx: SchoolContext,
  to: readonly NudgeTo[],
  { assignmentId, about }: { assignmentId: string | null; about: string }
): Promise<Nudged> {
  const supabase = untypedAdmin();
  const classOf = new Map(to.flatMap((x) => x.seatIds.map((id) => [id, x.classId] as const)));
  const seats = (
    await readByIds<Seat>([...classOf.keys()], async (part) => {
      const { data, error } = await supabase
        .from("school_seats")
        .select(
          "id, class_id, student_user_id, student:users!school_seats_student_user_id_fkey (email)"
        )
        .eq("school_id", ctx.school.id)
        .in("id", part)
        .is("removed_at", null);
      if (error) throw error;
      return (data ?? []) as Seat[];
    })
  ).filter((r) => classOf.get(r.id) === r.class_id);
  // a student in two of the classes is one person
  const people = new Map(seats.map((r) => [r.student_user_id, r]));
  const classes = [...new Set([...people.values()].map((r) => r.class_id))];

  // The database claims each student in one guarded statement (claim_school_nudges: a per-student
  // lock, the 20-hour check and the record together), so two presses at once cannot email a child
  // twice. Only the students it claims are emailed; a claim that cannot be made sends nothing.
  const claimed = new Map<string, string>();
  let asked = 0;
  const claim = async (classId: string) => {
    const ids = [...people.values()]
      .filter((r) => r.class_id === classId)
      .map((r) => r.student_user_id)
      // sorted: the function also takes its locks in this order, so two overlapping requests never deadlock
      .sort();
    const { data, error } = await supabase.rpc("claim_school_nudges", {
      p_school_id: ctx.school.id,
      p_class_id: classId,
      p_assignment_id: assignmentId,
      p_sender_id: ctx.viewer.userId,
      p_student_ids: ids,
    });
    if (error) return console.error("[school] nudge claim failed", error.message);
    asked += ids.length;
    for (const c of (data ?? []) as { student_user_id: string; nudge_id: string }[])
      claimed.set(c.student_user_id, c.nudge_id);
  };
  for (let i = 0; i < classes.length; i += TOGETHER)
    await Promise.all(classes.slice(i, i + TOGETHER).map(claim));

  const go = [...claimed].flatMap(([userId, nudgeId]) => {
    const email = emailOf(people.get(userId)!);
    return email ? [{ nudgeId, email }] : [];
  });
  const went = await sendNudges(
    go.map((x) => x.email),
    { teacher: ctx.viewer.firstName ?? "Your teacher", school: ctx.school.name, about }
  );
  // A nudge is its email: one that did not go out reached nobody, so its claim is given back (walk,
  // 2026-12-01: a refused email must not keep that student from being nudged again for a day).
  const sent = new Set(go.filter((_, i) => went[i]).map((x) => x.nudgeId));
  const unsent = [...claimed.values()].filter((id) => !sent.has(id));
  await readByIds(unsent, async (part) => {
    const { error } = await supabase.from("school_nudges").delete().in("id", part);
    // Deliberate: if this delete fails, that student keeps an unsent claim and cannot be nudged for
    // 20 hours. It costs them one nudge, never two emails.
    if (error) console.error("[school] unsent nudge not released", error.message);
    return [];
  });
  return {
    found: people.size,
    reached: sent.size,
    already: asked - claimed.size,
    missed: unsent.length + people.size - asked,
    failed: people.size > 0 && asked === 0,
  };
}
