import "server-only";
// What must be true before a class or one of its days changes: the class is still open, and each day is ahead,
// before the SAT, and free for the tutor.
import { cohortEnded } from "@/lib/checkout/cohort-ended";
import { centralDay } from "@/lib/dates/test-day";
import { clash, type ClassDay } from "./class-days";
import { adb } from "./db";
import { yearOf } from "./year";

/** Said to the admin as it is; nothing was changed. */
export class Refused extends Error {}

export interface OpenClass {
  id: string;
  name: string;
  status: string;
  sat_date: string;
  tutor_user_id: string;
  max_size: number;
  ended_at: string | null;
  archived_at: string | null;
}

/** "Mon, Mar 1, 5:00 PM", Central. */
export const dayWords = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: "America/Chicago",
    weekday: "short",
    month: "short",
    day: "numeric",
    ...yearOf(iso),
    hour: "numeric",
    minute: "2-digit",
  });

export async function anyClass(id: string): Promise<OpenClass> {
  const { data, error } = await adb()
    .from("cohorts")
    .select("id, name, status, sat_date, tutor_user_id, max_size, ended_at, archived_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Refused("That class was not found.");
  return data as OpenClass;
}

export async function openClass(id: string): Promise<OpenClass> {
  const c = await anyClass(id);
  if (cohortEnded(c, centralDay())) throw new Refused("That class is finished.");
  return c;
}

/** `days` are in order. `but`: rows that are these days themselves. */
export async function mustFit(
  c: Pick<OpenClass, "sat_date" | "tutor_user_id">,
  days: readonly ClassDay[],
  but: readonly string[] = []
): Promise<void> {
  if (!days.length) return;
  if (Date.parse(days[0].start) <= Date.now()) throw new Refused("That time has passed.");
  const last = days[days.length - 1];
  if (centralDay(Date.parse(last.start)) >= c.sat_date.slice(0, 10))
    throw new Refused(`${dayWords(last.start)} is not before this class's SAT.`);
  await mustBeFree(c.tutor_user_id, days, but);
}

/** The tutor teaches nothing else then: no class, no private session, no workshop. One called off does not count.
 *  `days` and `but` as above. */
export async function mustBeFree(
  tutorId: string,
  days: readonly ClassDay[],
  but: readonly string[] = []
): Promise<void> {
  const from = days[0].start;
  const to = days[days.length - 1].end;
  type Taken = { id: string; start: string; end: string };
  const taken = async (table: "sessions" | "bookings") =>
    adb()
      .from(table)
      .select("id, start:scheduled_start, end:scheduled_end")
      .eq("tutor_id", tutorId)
      .eq("status", "scheduled")
      .gt("scheduled_end", from)
      .lt("scheduled_start", to)
      .limit(1000);
  const workshops = adb()
    .from("live_events")
    .select("id, start:starts_at, end:ends_at")
    .eq("host_user_id", tutorId)
    .is("cancelled_at", null)
    .gt("ends_at", from)
    .lt("starts_at", to)
    .limit(1000);
  const read = await Promise.all([taken("sessions"), taken("bookings"), workshops]);
  const all = read.flatMap(({ data, error }) => {
    if (error) throw new Error(error.message);
    return (data ?? []) as Taken[];
  });
  const hit = clash(
    days,
    all.filter((r) => !but.includes(r.id))
  );
  if (hit) throw new Refused(`The tutor already teaches then: ${dayWords(hit.start)}.`);
}

/** The days still to come, in order. */
export async function comingDays(cohortId: string): Promise<(ClassDay & { id: string })[]> {
  const { data, error } = await adb()
    .from("sessions")
    .select("id, scheduled_start, scheduled_end")
    .eq("cohort_id", cohortId)
    .eq("status", "scheduled")
    .gt("scheduled_start", new Date().toISOString())
    .order("scheduled_start");
  if (error) throw new Error(error.message);
  return ((data ?? []) as { id: string; scheduled_start: string; scheduled_end: string }[]).map(
    (r) => ({ id: r.id, start: r.scheduled_start, end: r.scheduled_end })
  );
}

/** The names of these classes, for a sentence; empty for none. A name that cannot be read is "another class". */
export async function classNames(ids: string[]): Promise<string> {
  if (!ids.length) return "";
  const { data } = await adb().from("cohorts").select("name").in("id", ids);
  const names = ((data ?? []) as Array<{ name: string }>).map((c) => c.name);
  return names.join(" and ") || "another class";
}

/** The class a student sits in now, other than this one; empty when they sit in none. */
export async function otherClassOf(userId: string, cohortId: string): Promise<string> {
  const { data, error } = await adb()
    .from("cohort_members")
    .select("cohort_id")
    .eq("user_id", userId)
    .neq("cohort_id", cohortId)
    .is("left_at", null);
  if (error) throw new Error(error.message);
  return classNames(((data ?? []) as Array<{ cohort_id: string }>).map((m) => m.cohort_id));
}
