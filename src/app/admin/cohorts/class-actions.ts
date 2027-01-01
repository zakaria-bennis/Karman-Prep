"use server";

// Classes: make one, change it, close it, mark its setup done, bring an archived one back, add a student by email.
// Placing and taking out a student are in people/actions.ts. Zod first, then the real admin role.
import { testDateOpen } from "@/lib/dates/test-day";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { notProven, provenEmail } from "@/lib/auth/proven-email";
import { logAdmin } from "@/lib/admin/portal/activity";
import { Refused, anyClass, comingDays, mustFit, openClass } from "@/lib/admin/portal/class-fit";
import { adb } from "@/lib/admin/portal/db";
import { cohortEnded } from "@/lib/checkout/cohort-ended";
import { tellTutorChanged, tellTutorClosed, tellTutorGiven } from "@/lib/classes/tell-tutor";
import { centralDay } from "@/lib/dates/test-day";
import { later } from "@/lib/reserve/notify";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";
import { placeInClass } from "../people/actions";
import { exactly } from "@/lib/db/exact-email";

type Result = { ok: true; message?: string; id?: string } | { ok: false; error: string };

async function guarded(fn: (admin: AdminUser) => Promise<Result>): Promise<Result> {
  try {
    const r = await fn(await requireAdmin());
    revalidatePath("/admin/cohorts", "layout");
    return r;
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    if (err instanceof Refused) return { ok: false, error: err.message };
    console.error("[admin/classes]", err);
    return { ok: false, error: "Something went wrong. Nothing was changed." };
  }
}

const createSchema = z.object({
  name: z.string().trim().min(3, "Name the class.").max(80, "Keep the name short."),
  tutorId: z.string().uuid("Pick a tutor."),
  satDate: z.iso.date("Pick the SAT date."),
  seats: z
    .number()
    .int()
    .min(1)
    .max(MARCH_PROGRAM.paidSeats, `At most ${MARCH_PROGRAM.paidSeats} seats.`),
});

/** An SAT date a class can prepare for: official, and after today in Central (src/lib/dates/test-day.ts). */
async function mustBeOfficial(satDate: string) {
  if (!testDateOpen(satDate)) throw new Refused("That SAT date has passed.");
  const { data } = await adb()
    .from("sat_dates")
    .select("test_date")
    .eq("test_date", satDate)
    .maybeSingle();
  if (!data) throw new Refused("That is not an official SAT date.");
}

/** A new cohort class: forming until it starts. Small-group tier, the size the offer sells. A class
 *  is tied to the official SAT it prepares for, so the date must be one in sat_dates, still ahead. */
export async function createClass(input: unknown): Promise<Result> {
  const v = createSchema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  return guarded(async () => {
    await mustBeOfficial(v.data.satDate);
    const { data, error } = await adb()
      .from("cohorts")
      .insert({
        name: v.data.name,
        tier: "small_group",
        sat_date: v.data.satDate,
        tutor_user_id: v.data.tutorId,
        max_size: v.data.seats,
        status: "forming",
      })
      .select("id")
      .single();
    if (error) return { ok: false, error: "The class could not be made." };
    later(() => tellTutorGiven(String(data.id)));
    return { ok: true, message: "Class made.", id: String(data.id) };
  });
}

const idSchema = z.object({ cohortId: z.string().uuid() });

/** Changes a class's name, tutor, SAT date or seats. A new tutor takes every day still to come, and the class is
 *  told who teaches it now. */
export async function saveClass(input: unknown): Promise<Result> {
  const v = createSchema.extend(idSchema.shape).safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  return guarded(async (admin) => {
    const { cohortId, name, tutorId, satDate, seats } = v.data;
    const c = await openClass(cohortId);
    const newTutor = tutorId !== c.tutor_user_id;
    if (satDate !== c.sat_date.slice(0, 10)) await mustBeOfficial(satDate);
    const { count, error: unread } = await adb()
      .from("cohort_members")
      .select("user_id", { count: "exact", head: true })
      .eq("cohort_id", cohortId)
      .is("left_at", null);
    if (unread) throw new Error(unread.message);
    if (seats < (count ?? 0)) throw new Refused(`${count} students are in it already.`);
    const days = await comingDays(cohortId);
    const ids = days.map((d) => d.id);
    await mustFit({ sat_date: satDate, tutor_user_id: tutorId }, days, ids);
    const { data, error } = await adb()
      .from("cohorts")
      .update({ name, tutor_user_id: tutorId, sat_date: satDate, max_size: seats })
      .eq("id", cohortId)
      .eq("tutor_user_id", c.tutor_user_id)
      .select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) throw new Refused("The class was just changed. Look again.");
    if (newTutor && ids.length) {
      const moved = await adb().from("sessions").update({ tutor_id: tutorId }).in("id", ids);
      if (moved.error) {
        // the days could not follow: the class goes back to the tutor who still has them
        await adb().from("cohorts").update({ tutor_user_id: c.tutor_user_id }).eq("id", cohortId);
        throw new Error(moved.error.message);
      }
    }
    await logAdmin(admin, "class changed", `class:${cohortId}`, `Changed ${name}`);
    if (!newTutor) return { ok: true, message: "Saved." };
    later(() => tellTutorChanged(cohortId, c.tutor_user_id));
    return { ok: true, message: "Saved. The class and both tutors are being emailed." };
  });
}

/** Closes a class. Its students leave first: closing one they are in would end the plan they paid for. */
export async function closeClass(input: unknown): Promise<Result> {
  const v = idSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "Check the class." };
  return guarded(async (admin) => {
    const c = await anyClass(v.data.cohortId);
    if (c.archived_at) throw new Refused("That class is closed already.");
    if (!cohortEnded(c, centralDay())) {
      const { count, error } = await adb()
        .from("cohort_members")
        .select("user_id", { count: "exact", head: true })
        .eq("cohort_id", c.id)
        .is("left_at", null);
      if (error) throw new Error(error.message);
      if (count) throw new Refused("Place its students in another class first.");
    }
    const ids = (await comingDays(c.id)).map((d) => d.id);
    const { error } = await adb()
      .from("cohorts")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", c.id);
    if (error) throw new Error(error.message);
    if (ids.length) {
      const off = await adb().from("sessions").update({ status: "cancelled" }).in("id", ids);
      if (off.error) {
        await adb().from("cohorts").update({ archived_at: null }).eq("id", c.id);
        throw new Error(off.error.message);
      }
      later(() => tellTutorClosed(c.id));
    }
    await logAdmin(admin, "class closed", `class:${c.id}`, `Closed ${c.name}`);
    return {
      ok: true,
      message: ids.length
        ? "Closed. Its coming days are off, and the tutor is being emailed."
        : "Closed.",
    };
  });
}

export async function setSetupDone(input: unknown): Promise<Result> {
  const v = idSchema.extend({ done: z.boolean() }).safeParse(input);
  if (!v.success) return { ok: false, error: "Check the class." };
  return guarded(async () => {
    const { error } = await adb()
      .from("cohorts")
      .update({ setup_completed_at: v.data.done ? new Date().toISOString() : null })
      .eq("id", v.data.cohortId);
    if (error) return { ok: false, error: "It could not be saved." };
    return { ok: true, message: v.data.done ? "Set up." : "Marked as not set up." };
  });
}

export async function bringBack(input: unknown): Promise<Result> {
  const v = idSchema.safeParse(input);
  if (!v.success) return { ok: false, error: "Check the class." };
  return guarded(async () => {
    const { error } = await adb()
      .from("cohorts")
      .update({ archived_at: null })
      .eq("id", v.data.cohortId);
    if (error) return { ok: false, error: "It could not be brought back." };
    return { ok: true, message: "Back in the list." };
  });
}

const addSchema = idSchema.extend({
  email: z.string().trim().toLowerCase().email("Type the student's email."),
});

/** Adds a student to this class by their email. */
export async function addByEmail(input: unknown): Promise<Result> {
  const v = addSchema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the email." };
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "Only admins can do this." };
  }
  const { data } = await adb()
    .from("users")
    .select("id, clerk_id")
    .ilike("email", exactly(v.data.email))
    .maybeSingle();
  if (!data) return { ok: false, error: "No account has that email yet." };
  if (!(await provenEmail(data.clerk_id, v.data.email)))
    return { ok: false, error: notProven(v.data.email) };
  return placeInClass({ userId: data.id, cohortId: v.data.cohortId });
}
