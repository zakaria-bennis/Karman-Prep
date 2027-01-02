"use server";

// What the founder does to a school on file, and to a request he turns down (his answer, 2026-12-30: a school
// pays by his invoice, and he marks it paid with a new end date). Admins only, input through Zod, and each one
// leaves a line in his log. A school's last day and its students' Pro move together in the database
// (set_school_time, close_school).
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { logAdmin } from "@/lib/admin/portal/activity";
import { adminDb } from "@/lib/admin/plans";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { exactly } from "@/lib/db/exact-email";
import { SCHOOL_CALL_SOURCE } from "@/lib/marketing/school-call";
import { tellRemoved } from "@/lib/school/member-news";
import { takeOffSchool } from "@/lib/school/teachers";
import { formatLongDate } from "@/lib/school/terms";
import type { Result } from "../_portal/client";
import { addAdmin, atAnotherSchool, whoTheyAre } from "./add-admin";
import {
  addAdminInput,
  closeInput,
  personInput,
  renameInput,
  requestInput,
  timeInput,
} from "./schemas";

const AGAIN = "That didn't save. Try again.";
type School = { id: string; name: string; free_until?: string | null; closed_at?: string | null };
type Person = { id: string; first_name?: string; last_name?: string; role?: string };
type Mail = { email: string | null };
/** What a line about someone at a school is kept under. It holds their account's id too: deleting the account blanks
 *  every line that does. */
const about = (school: School, userId?: string) =>
  `school:${school.id}${userId ? `:${userId}` : ""}`;

/** Checks the input and who asks, finds the school, and runs. */
async function onSchool<S extends z.ZodType<{ schoolId: string }>>(
  schema: S,
  input: unknown,
  run: (v: z.output<S>, school: School, admin: AdminUser) => Promise<Result>
): Promise<Result> {
  const v = schema.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  try {
    const admin = await requireAdmin();
    const { data, error } = await adminDb()
      .from("schools")
      .select("id, name, free_until, closed_at")
      .eq("id", v.data.schoolId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return { ok: false, error: "That school was not found." };
    const done = await run(v.data, data as School, admin);
    if (done.ok) revalidatePath("/admin", "layout");
    return done;
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Admins only." };
    console.error("[schools]", err instanceof Error ? err.message : err);
    return { ok: false, error: AGAIN };
  }
}

/** A new last day: paid for, or only moved. It opens a closed school again. */
export async function setSchoolTime(input: z.input<typeof timeInput>): Promise<Result> {
  return onSchool(timeInput, input, async ({ until, paid, was, closed }, school, admin) => {
    const now = school.free_until?.slice(0, 10);
    if (closed === false && school.closed_at)
      return { ok: false, error: `${school.name} was closed in the meantime. Look again.` };
    if (was && now && now !== was)
      return {
        ok: false,
        error: `The last day was changed to ${formatLongDate(now)} in the meantime. Look again.`,
      };
    const { data, error } = await adminDb().rpc("set_school_time", {
      p_school_id: school.id,
      p_until: until,
      p_paid: paid,
    });
    if (error || !data) throw new Error(error?.message ?? "the school's time was not set");
    const day = formatLongDate(until);
    const words = paid ? `${school.name} is paid until ${day}` : `${school.name} ends ${day}`;
    await logAdmin(admin, paid ? "school paid" : "school date", `school:${school.id}`, words);
    return { ok: true, message: `${words}. Its students have Pro through that day.` };
  });
}

export async function closeSchool(input: z.input<typeof closeInput>): Promise<Result> {
  return onSchool(closeInput, input, async (_, school, admin) => {
    const { data, error } = await adminDb().rpc("close_school", { p_school_id: school.id });
    if (error) throw new Error(error.message);
    if (!data) return { ok: false, error: `${school.name} is already closed.` };
    await logAdmin(admin, "school closed", `school:${school.id}`, `Closed ${school.name}`);
    return {
      ok: true,
      message: `${school.name} is closed. Its students are now on the Free plan.`,
    };
  });
}

export async function renameSchool(input: z.input<typeof renameInput>): Promise<Result> {
  return onSchool(renameInput, input, async ({ name }, school, admin) => {
    const { error } = await adminDb()
      .from("schools")
      .update({ name, updated_at: new Date().toISOString() })
      .eq("id", school.id);
    if (error) throw new Error(error.message);
    await logAdmin(admin, "school renamed", `school:${school.id}`, `${school.name} is now ${name}`);
    return { ok: true, message: `The school is now called ${name}.` };
  });
}

/** Without `sure` nobody is added: it says why they can't be, or `ask`, the one question, with who they are here. */
export async function addSchoolAdmin(
  input: z.input<typeof addAdminInput>
): Promise<Result & { ask?: boolean }> {
  return onSchool(addAdminInput, input, async ({ email, sure }, school, admin) => {
    const { data, error } = await adminDb()
      .from("users")
      .select("id, first_name, last_name, role")
      .ilike("email", exactly(email))
      .limit(2);
    if (error) throw new Error(error.message);
    const people = (data ?? []) as Person[];
    // an email is not unique in `users`, so two matches are never settled by taking the first
    if (people.length > 1)
      return {
        ok: false,
        error: `Two Karman accounts use ${email}. Open People and remove or fix one of them first.`,
      };
    const elsewhere = people[0] && (await atAnotherSchool(people[0].id, email, school.id));
    if (elsewhere) return { ok: false, error: elsewhere };
    if (people[0]) {
      const { data: runs, error: unread } = await adminDb()
        .from("school_members")
        .select("school_id, role")
        .eq("user_id", people[0].id);
      if (unread) throw new Error(unread.message);
      const here = (runs ?? []) as { school_id: string; role: string }[];
      if (here.some((m) => m.school_id === school.id && m.role === "admin"))
        return { ok: false, error: `${email} is an administrator of ${school.name} already.` };
    }
    if (!sure) {
      const who = whoTheyAre(people[0], email);
      return {
        ok: false,
        ask: true,
        error: [
          who,
          "They see its classes and students, and are told.",
          !people[0] && "With no account yet, they get an invite by email.",
        ]
          .filter(Boolean)
          .join(" "),
      };
    }
    const said = await addAdmin(school, email, people[0]?.id ?? null, admin);
    if (!said) return { ok: false, error: AGAIN };
    await logAdmin(
      admin,
      "school admin",
      about(school, people[0]?.id),
      `Added ${email} to ${school.name}`
    );
    return { ok: true, message: said };
  });
}

/** Takes an admin off a school, or cancels the invite of one who never signed in. A school keeps one of
 *  them, and one who has signed in while it has one. */
export async function removeSchoolAdmin(input: z.input<typeof personInput>): Promise<Result> {
  return onSchool(personInput, input, async ({ id }, school, admin) => {
    const db = adminDb();
    const now = new Date().toISOString();
    const [members, invites] = await Promise.all([
      db
        .from("school_members")
        .select("user_id, user:users!school_members_user_id_fkey (email)")
        .eq("school_id", school.id)
        .eq("role", "admin"),
      db
        .from("school_invites")
        .select("id, email")
        .eq("school_id", school.id)
        .eq("role", "admin")
        .is("accepted_at", null)
        .is("revoked_at", null)
        .gt("expires_at", now),
    ]);
    if (members.error || invites.error) throw new Error("its admins could not be read");
    const inside = (members.data ?? []) as { user_id: string; user: Mail | Mail[] | null }[];
    const invited = (invites.data ?? []) as { id: string; email: string }[];
    const runs = inside.map((m) => m.user_id);
    const asked = invited.map((i) => i.id);
    if (![...runs, ...asked].includes(id))
      return { ok: false, error: "That person was not found." };
    if (runs.length + asked.length === 1)
      return { ok: false, error: "A school needs an administrator. Add another one first." };
    if (runs.length === 1 && runs.includes(id))
      return {
        ok: false,
        error: "No other administrator has signed in yet. Remove this one after another has.",
      };
    if (runs.includes(id)) {
      if (!(await takeOffSchool(school.id, id))) return { ok: false, error: AGAIN };
      await tellRemoved(id, { from: "Karman support", school });
    } else {
      const { error } = await db
        .from("school_invites")
        .update({ revoked_at: now })
        .eq("id", id)
        .eq("school_id", school.id)
        .is("accepted_at", null);
      if (error) throw new Error(error.message);
    }
    const mail = inside.flatMap((m) => (m.user_id === id ? (m.user ?? []) : []))[0]?.email;
    const whose = mail ?? invited.find((i) => i.id === id)?.email;
    await logAdmin(
      admin,
      "school admin",
      about(school, runs.includes(id) ? id : undefined),
      `Removed ${whose ?? "someone"}, an administrator of ${school.name}`
    );
    return { ok: true, message: "Access removed." };
  });
}

/** "Not going ahead" on a request, and putting it back. */
export async function settleRequest(input: z.input<typeof requestInput>): Promise<Result> {
  const v = requestInput.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the form." };
  try {
    const admin = await requireAdmin();
    const db = adminDb();
    const { data, error } = await db
      .from("marketing_leads")
      .select("id, details")
      .eq("id", v.data.id)
      .eq("source", SCHOOL_CALL_SOURCE)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return { ok: false, error: "That request isn't there any more." };
    const { notGoingAhead: _, ...details } = (data.details ?? {}) as Record<string, unknown>;
    const { error: unsaved } = await db
      .from("marketing_leads")
      .update({
        details: v.data.goingAhead
          ? details
          : { ...details, notGoingAhead: new Date().toISOString() },
      })
      .eq("id", v.data.id);
    if (unsaved) throw new Error(unsaved.message);
    const name = typeof details.school === "string" ? details.school : "A school";
    const words = v.data.goingAhead ? `${name} is a request again` : `${name} is not going ahead`;
    await logAdmin(admin, "school request", `school:${v.data.id}`, words);
    revalidatePath("/admin", "layout");
    return { ok: true, message: `${words}.` };
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Admins only." };
    console.error("[schools]", err instanceof Error ? err.message : err);
    return { ok: false, error: AGAIN };
  }
}
