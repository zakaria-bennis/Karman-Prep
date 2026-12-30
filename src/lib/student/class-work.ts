import "server-only";
/*
 * When a Cohort student's own study plan steps aside (founder, 2026-12-30: it "opens the day their
 * pro membership unlocks", and "when class starts, the tutor's homework takes over"): on the first class day, once the class has
 * homework. Homework set before that day is shown beside the plan, and a class that has started with none
 * leaves the plan where it is, so Homework is never empty.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { centralDay, dayOf } from "@/lib/dates/test-day";
import { twice } from "@/lib/db/twice";

type Row = Readonly<Record<string, unknown>>;

/** The student's class now: the one they joined last whose SAT is not over. An earlier cohort's, still open on
 *  the account, says nothing about the next one. */
function classNow(cohorts: readonly Row[], today: string) {
  return cohorts
    .map((m) => {
      const c = m.cohorts as { tutor_user_id?: string | null; sat_date?: string | null } | null;
      return {
        id: String(m.cohort_id),
        joinedAt: Date.parse(String(m.joined_at)) || 0,
        tutor: c?.tutor_user_id ?? null,
        satDay: dayOf(c?.sat_date ?? null),
      };
    })
    .filter((c) => !c.satDay || c.satDay >= today)
    .sort((a, b) => b.joinedAt - a.joinedAt)[0];
}

/** Whether the class's homework has taken over. Throws when that cannot be read, on two tries. */
export async function classTookOver(
  db: SupabaseClient,
  taught: { cohorts: readonly Row[]; tutorWork: readonly Row[] },
  /** On an outside tutor's code too: that tutor's homework is not the class's. */
  onCode: boolean,
  now: Date = new Date()
): Promise<boolean> {
  const today = centralDay(now);
  const own = classNow(taught.cohorts, today);
  if (!own) return false;
  const first = async (table: string, column: string) =>
    twice(async () => {
      let read = db.from(table).select(column).eq("cohort_id", own.id);
      if (table === "sessions") read = read.neq("status", "cancelled");
      const { data, error } = await read.order(column).limit(1);
      if (error) throw new Error(error.message);
      return (data as unknown as Row[] | null)?.[0]?.[column] as string | undefined;
    });
  // since they joined, so a tutor's homework from an earlier class does not count
  const given = taught.tutorWork.some(
    (w) =>
      Date.parse(String(w.created_at)) >= own.joinedAt &&
      (!onCode || w.assigned_by_user_id === own.tutor)
  );
  if (!given && !(await first("cohort_homework", "id"))) return false;
  const start = await first("sessions", "scheduled_start");
  // no class on the calendar yet: its homework is the only start there is
  return !start || centralDay(new Date(start)) <= today;
}
