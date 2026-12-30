"use server";

// A class's days: put them on the calendar. Zod first, then the real admin role; each change writes one line to
// the founder's log (admin_activity).
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logAdmin } from "@/lib/admin/portal/activity";
import { clash, planDays, type ClassDay } from "@/lib/admin/portal/class-days";
import { adb } from "@/lib/admin/portal/db";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { cohortEnded } from "@/lib/checkout/cohort-ended";
import { centralDay } from "@/lib/dates/test-day";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";

type Result = { ok: true; message?: string } | { ok: false; error: string };
class Refused extends Error {}

async function run<S extends z.ZodType>(
  schema: S,
  input: unknown,
  work: (v: z.output<S>, admin: AdminUser) => Promise<string>
): Promise<Result> {
  const v = schema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  try {
    const admin = await requireAdmin();
    const message = await work(v.data, admin);
    revalidatePath("/admin/cohorts", "layout");
    return { ok: true, message };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    if (err instanceof Refused) return { ok: false, error: err.message };
    console.error("[admin/class-days]", err);
    return { ok: false, error: "That did not go through. Nothing was changed." };
  }
}

const words = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: "America/Chicago",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

type Cohort = {
  id: string;
  name: string;
  status: string;
  sat_date: string;
  tutor_user_id: string;
  ended_at: string | null;
  archived_at: string | null;
};

async function openClass(id: string): Promise<Cohort> {
  const { data, error } = await adb()
    .from("cohorts")
    .select("id, name, status, sat_date, tutor_user_id, ended_at, archived_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const c = data as Cohort | null;
  if (!c) throw new Refused("That class was not found.");
  if (cohortEnded(c, centralDay())) throw new Refused("That class is finished.");
  return c;
}

/** Each day must be ahead, before the SAT, and free for the tutor: no other class and no 1:1 session then. */
async function mustFit(c: Cohort, days: readonly ClassDay[], but?: string) {
  if (Date.parse(days[0].start) <= Date.now()) throw new Refused("That time has passed.");
  const last = days[days.length - 1];
  if (centralDay(Date.parse(last.start)) >= c.sat_date.slice(0, 10))
    throw new Refused(`${words(last.start)} is not before this class's SAT.`);
  const taken = async (table: "sessions" | "bookings") => {
    const { data, error } = await adb()
      .from(table)
      .select("id, scheduled_start, scheduled_end")
      .eq("tutor_id", c.tutor_user_id)
      .eq("status", "scheduled")
      .gt("scheduled_end", days[0].start)
      .lt("scheduled_start", last.end)
      .limit(1000);
    if (error) throw new Error(error.message);
    return ((data ?? []) as { id: string; scheduled_start: string; scheduled_end: string }[])
      .filter((r) => r.id !== but)
      .map((r) => ({ start: r.scheduled_start, end: r.scheduled_end }));
  };
  const hit = clash(days, [...(await taken("sessions")), ...(await taken("bookings"))]);
  if (hit) throw new Refused(`The tutor already teaches then: ${words(hit.start)}.`);
}

const cohortId = z.string().uuid("That class was not found.");
const day = z.iso.date("Pick the day.");
const time = z.string().regex(/^\d{2}:\d{2}$/, "Pick the time.");
const minutes = z.number().int().min(30, "At least 30 minutes.").max(180, "At most 3 hours.");

const addInput = z.object({
  cohortId,
  first: day,
  weekdays: z.array(z.number().int().min(0).max(6)).min(1, "Pick a weekday.").max(7),
  time,
  minutes,
  count: z
    .number()
    .int()
    .min(1, "At least one class day.")
    .max(MARCH_PROGRAM.totalClasses, `At most ${MARCH_PROGRAM.totalClasses} at a time.`),
});

/** Puts a class's days on the calendar. The students' calendar, the reminders, the attendance and the email about
 *  the first class all read these rows. */
export async function addClassDays(input: unknown): Promise<Result> {
  return run(addInput, input, async (v, admin) => {
    const c = await openClass(v.cohortId);
    const days = planDays(v);
    if (!days?.length) throw new Refused("Check the day and the time.");
    await mustFit(c, days);
    const { error } = await adb()
      .from("sessions")
      .insert(
        days.map((d) => ({
          cohort_id: c.id,
          tutor_id: c.tutor_user_id,
          scheduled_start: d.start,
          scheduled_end: d.end,
          status: "scheduled",
        }))
      );
    if (error) throw new Error(error.message);
    const said = `${days.length} class ${days.length === 1 ? "day" : "days"}`;
    await logAdmin(admin, "class days added", `class:${c.id}`, `Added ${said} to ${c.name}`);
    return `${said} added.`;
  });
}
