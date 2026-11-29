"use server";

// Classes: make one, mark its setup done, bring an archived one back, add a student by email.
// Placing and taking out a student are in people/actions.ts. Zod first, then the real admin role.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { adb } from "@/lib/admin/portal/db";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";
import { placeInClass } from "../people/actions";

type Result = { ok: true; message?: string; id?: string } | { ok: false; error: string };

async function guarded(fn: () => Promise<Result>): Promise<Result> {
  try {
    await requireAdmin();
    const r = await fn();
    revalidatePath("/admin/cohorts", "layout");
    return r;
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    console.error("[admin/classes]", err);
    return { ok: false, error: "Something went wrong. Nothing was changed." };
  }
}

const createSchema = z.object({
  name: z.string().trim().min(3, "Name the class.").max(80, "Keep the name short."),
  tutorId: z.string().uuid("Pick a tutor."),
  startsOn: z.iso.date("Pick the first class's date."),
  seats: z
    .number()
    .int()
    .min(1)
    .max(MARCH_PROGRAM.paidSeats, `At most ${MARCH_PROGRAM.paidSeats} seats.`),
});

/** A new cohort class: forming until it starts. Small-group tier, the size the offer sells. */
export async function createClass(input: unknown): Promise<Result> {
  const v = createSchema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  return guarded(async () => {
    const { data, error } = await adb()
      .from("cohorts")
      .insert({
        name: v.data.name,
        tier: "small_group",
        sat_date: v.data.startsOn,
        tutor_user_id: v.data.tutorId,
        max_size: v.data.seats,
        status: "forming",
      })
      .select("id")
      .single();
    if (error) return { ok: false, error: "The class could not be made." };
    return { ok: true, message: "Class made.", id: String(data.id) };
  });
}

const idSchema = z.object({ cohortId: z.string().uuid() });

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
    .select("id")
    .ilike("email", v.data.email)
    .maybeSingle();
  if (!data) return { ok: false, error: "No account has that email yet." };
  return placeInClass({ userId: data.id, cohortId: v.data.cohortId });
}
