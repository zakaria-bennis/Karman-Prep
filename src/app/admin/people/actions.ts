"use server";

// What the founder does to one person, from their page: place in a class or take them out, give a
// Private student their tutor, link or unlink a parent, change their role, give a diagnostic retake, keep a note. Plan changes are in
// plan-actions.ts. Every action validates with Zod and checks the real admin role on the server first.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { adb } from "@/lib/admin/portal/db";
import { exactly } from "@/lib/db/exact-email";

export type PersonActionResult = { ok: true; message?: string } | { ok: false; error: string };

class Refused extends Error {}

async function run(
  schema: z.ZodType,
  input: unknown,
  fn: (data: never, admin: AdminUser) => Promise<string | undefined>
): Promise<PersonActionResult> {
  const v = schema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  try {
    const admin = await requireAdmin();
    const message = await fn(v.data as never, admin);
    revalidatePath("/admin/people", "layout");
    revalidatePath("/admin/cohorts", "layout");
    revalidatePath("/admin/private");
    return { ok: true, message };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can do this." };
    if (err instanceof Refused) return { ok: false, error: err.message };
    console.error("[admin/people]", err);
    return { ok: false, error: "Something went wrong. Nothing was changed." };
  }
}

const uuid = z.string().uuid("That person was not found.");

const placeSchema = z.object({ userId: uuid, cohortId: z.string().uuid("Pick a class.") });

/** Places a student in a class. A student is in one class at a time, so any other is left first. */
export async function placeInClass(input: unknown): Promise<PersonActionResult> {
  return run(placeSchema, input, async ({ userId, cohortId }: z.infer<typeof placeSchema>) => {
    const db = adb();
    const [{ data: who }, { data: cohort }, { data: seated }] = await Promise.all([
      db.from("users").select("id, role").eq("id", userId).maybeSingle(),
      db.from("cohorts").select("id, name, max_size, archived_at").eq("id", cohortId).maybeSingle(),
      db.from("cohort_members").select("user_id").eq("cohort_id", cohortId).is("left_at", null),
    ]);
    if (!who || who.role !== "student")
      throw new Refused("Only students can be placed in a class.");
    if (!cohort || cohort.archived_at) throw new Refused("That class is not open.");
    const filled = (seated ?? []) as Array<{ user_id: string }>;
    if (filled.some((m) => m.user_id === userId)) return `Already in ${cohort.name}.`;
    if (filled.length >= (cohort.max_size ?? 6)) throw new Refused(`${cohort.name} is full.`);
    const now = new Date().toISOString();
    const left = await db
      .from("cohort_members")
      .update({ left_at: now })
      .eq("user_id", userId)
      .is("left_at", null);
    if (left.error) throw new Error(left.error.message);
    const { error } = await db
      .from("cohort_members")
      .upsert({ cohort_id: cohortId, user_id: userId, joined_at: now, left_at: null });
    if (error) throw new Error(error.message);
    return `Placed in ${cohort.name}.`;
  });
}

const leaveSchema = z.object({ userId: uuid, cohortId: z.string().uuid() });

/** Takes a student out of a class (kept in its history). */
export async function takeOutOfClass(input: unknown): Promise<PersonActionResult> {
  return run(leaveSchema, input, async ({ userId, cohortId }: z.infer<typeof leaveSchema>) => {
    const { error } = await adb()
      .from("cohort_members")
      .update({ left_at: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("cohort_id", cohortId)
      .is("left_at", null);
    if (error) throw new Error(error.message);
    return "Taken out of the class.";
  });
}

const linkSchema = z.object({
  userId: uuid,
  /** The other person, found by email. */
  email: z.string().trim().toLowerCase().email("Type the other person's email."),
});

/** Links a parent and a student. Works from either one's page. */
export async function linkFamily(input: unknown): Promise<PersonActionResult> {
  return run(linkSchema, input, async ({ userId, email }: z.infer<typeof linkSchema>) => {
    const db = adb();
    const [{ data: me }, { data: other }] = await Promise.all([
      db.from("users").select("id, role").eq("id", userId).maybeSingle(),
      db.from("users").select("id, role, first_name").ilike("email", exactly(email)).maybeSingle(),
    ]);
    if (!me) throw new Refused("That person was not found.");
    if (!other) throw new Refused("Nobody has an account with that email yet.");
    const pair =
      me.role === "parent" && other.role === "student"
        ? { parent_user_id: me.id, student_user_id: other.id }
        : me.role === "student" && other.role === "parent"
          ? { parent_user_id: other.id, student_user_id: me.id }
          : null;
    if (!pair) throw new Refused("A link joins one parent and one student.");
    const { error } = await db.from("parent_student_links").insert(pair);
    if (error && error.code !== "23505") throw new Error(error.message);
    return error ? "Already linked." : "Linked.";
  });
}

const unlinkSchema = z.object({ parentId: uuid, studentId: uuid });

export async function unlinkFamily(input: unknown): Promise<PersonActionResult> {
  return run(unlinkSchema, input, async ({ parentId, studentId }: z.infer<typeof unlinkSchema>) => {
    const { error } = await adb()
      .from("parent_student_links")
      .delete()
      .eq("parent_user_id", parentId)
      .eq("student_user_id", studentId);
    if (error) throw new Error(error.message);
    return "Unlinked.";
  });
}

const roleSchema = z.object({
  userId: uuid,
  role: z.enum(["student", "parent", "tutor", "admin"]),
});

/** Changes a role. An admin cannot take away their own admin role here. */
export async function setRole(input: unknown): Promise<PersonActionResult> {
  return run(roleSchema, input, async ({ userId, role }: z.infer<typeof roleSchema>, admin) => {
    if (userId === admin.userId && role !== "admin")
      throw new Refused("You cannot take away your own admin role.");
    const { error } = await adb().from("users").update({ role }).eq("id", userId);
    if (error) throw new Error(error.message);
    return "Role changed.";
  });
}

const retakeSchema = z.object({ userId: uuid });

/** One more diagnostic retake. */
export async function giveRetake(input: unknown): Promise<PersonActionResult> {
  return run(retakeSchema, input, async ({ userId }: z.infer<typeof retakeSchema>) => {
    const db = adb();
    const { data, error } = await db
      .from("users")
      .select("diagnostic_retakes_remaining")
      .eq("id", userId)
      .maybeSingle();
    if (error || !data) throw new Refused("That person was not found.");
    const next = Number(data.diagnostic_retakes_remaining ?? 0) + 1;
    const up = await db
      .from("users")
      .update({ diagnostic_retakes_remaining: next })
      .eq("id", userId);
    if (up.error) throw new Error(up.error.message);
    return "Retake given.";
  });
}

const noteSchema = z.object({
  userId: uuid,
  body: z
    .string()
    .trim()
    .min(2, "Write the note first.")
    .max(2000, "Keep it under 2,000 characters."),
});

/** A note on the person (a refund promised, a call, anything to remember). Kept with their CRM
 *  contact, so it shows in Leads too. */
export async function addNote(input: unknown): Promise<PersonActionResult> {
  return run(noteSchema, input, async ({ userId, body }: z.infer<typeof noteSchema>, admin) => {
    const db = adb();
    const { data: who } = await db.from("users").select("email").eq("id", userId).maybeSingle();
    if (!who) throw new Refused("That person was not found.");
    // the CRM's own key (lib/admin/crm): the lower-cased email, or user:<id> without one
    const key = who.email ? String(who.email).trim().toLowerCase() : `user:${userId}`;
    // a note hangs off the person's contact row, which most people do not have yet
    const { error: contactError } = await db
      .from("crm_contacts")
      .upsert({ contact_key: key }, { onConflict: "contact_key", ignoreDuplicates: true });
    if (contactError) throw new Error(contactError.message);
    const { error } = await db
      .from("crm_notes")
      .insert({ contact_key: key, body, author_user_id: admin.userId });
    if (error) throw new Error(error.message);
    return "Note saved.";
  });
}

const tutorSchema = z.object({ userId: uuid, tutorId: z.string().uuid("Pick a tutor.") });
const TUTOR_ROLES = ["tutor", "affiliate_tutor", "admin"];

/** Gives a student their one-to-one tutor (Private). A student has one tutor at a time, so the
 *  current one is ended first; if the new one cannot be saved, the old one is put back. */
export async function assignTutor(input: unknown): Promise<PersonActionResult> {
  return run(tutorSchema, input, async ({ userId, tutorId }: z.infer<typeof tutorSchema>) => {
    const db = adb();
    const [{ data: who }, { data: tutor }, { data: current }] = await Promise.all([
      db.from("users").select("id, role").eq("id", userId).maybeSingle(),
      db.from("users").select("id, role, first_name, last_name").eq("id", tutorId).maybeSingle(),
      db
        .from("tutor_assignments")
        .select("id, tutor_user_id")
        .eq("student_user_id", userId)
        .is("ended_at", null)
        .maybeSingle(),
    ]);
    if (!who || who.role !== "student") throw new Refused("Only students can have a tutor.");
    if (!tutor || !TUTOR_ROLES.includes(String(tutor.role)))
      throw new Refused("That person is not a tutor.");
    const name = [tutor.first_name, tutor.last_name].filter(Boolean).join(" ") || "this tutor";
    const was = current as { id: string; tutor_user_id: string } | null;
    if (was?.tutor_user_id === tutorId) return `Already with ${name}.`;
    if (was) {
      const ended = await db
        .from("tutor_assignments")
        .update({ ended_at: new Date().toISOString() })
        .eq("id", was.id)
        .is("ended_at", null);
      if (ended.error) throw new Error(ended.error.message);
    }
    const { error } = await db
      .from("tutor_assignments")
      .insert({ tutor_user_id: tutorId, student_user_id: userId });
    if (error) {
      if (was) await db.from("tutor_assignments").update({ ended_at: null }).eq("id", was.id);
      if (error.code === "23505")
        throw new Refused("Someone else just changed this student's tutor. Reload and try again.");
      throw new Error(error.message);
    }
    return `${name} is now their tutor.`;
  });
}
