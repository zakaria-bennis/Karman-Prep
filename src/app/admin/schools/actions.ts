"use server";

// ============================================================
// /admin/schools: create a school. Admin only (requireAdmin
// reads the real role from the database), input through Zod,
// service-role writes to `schools` and `school_members` (the
// school's admin), and, when it answers a request, a note on
// that request. An admin with no account yet is emailed an
// invite, and the school is theirs when they first sign in.
// What happens to a school after that is in school-actions.ts.
// ============================================================

import { revalidatePath } from "next/cache";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { adminDb } from "@/lib/admin/plans";
import { SCHOOL_CALL_SOURCE } from "@/lib/marketing/school-call";
import { createSchoolInput, type CreateSchoolInput } from "./schemas";
import { exactly } from "@/lib/db/exact-email";
import { formatLongDate } from "@/lib/school/terms";
import { addAdmin, atAnotherSchool, whoTheyAre } from "./add-admin";

/** With `ask`, nothing was made: it says who the administrator is, and the next press, with `sure`, makes it. */
export type CreateSchoolResult =
  | { ok: true; message: string }
  | { ok: false; error: string; ask?: boolean };

export async function createSchool(input: CreateSchoolInput): Promise<CreateSchoolResult> {
  const parsed = createSchoolInput.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };
  let admin: AdminUser;
  try {
    admin = await requireAdmin();
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Admins only." };
    throw err;
  }
  const { name, paid, until, adminEmail, requestId, sure } = parsed.data;
  const db = adminDb();
  let told = "";

  try {
    const people = await db
      .from("users")
      .select("id, email, first_name, last_name, role")
      .ilike("email", exactly(adminEmail))
      .limit(2);
    if (people.error) throw new Error(people.error.message);
    // an email is not unique in `users`, so two matches are never settled by taking the first
    if ((people.data ?? []).length > 1)
      return {
        ok: false,
        error: `Two Karman accounts use ${adminEmail}. Open People, find which one is theirs, and remove or fix the other first.`,
      };
    const person = (people.data ?? [])[0] as { id: string; role?: string } | undefined;

    let request: { id: string; details: Record<string, unknown> } | null = null;
    if (requestId) {
      const found = await db
        .from("marketing_leads")
        .select("id, details")
        .eq("id", requestId)
        .eq("source", SCHOOL_CALL_SOURCE)
        .maybeSingle();
      if (found.error) throw new Error(found.error.message);
      if (!found.data) return { ok: false, error: "That request isn't there any more." };
      request = found.data as { id: string; details: Record<string, unknown> };
      if (request.details?.schoolId)
        return { ok: false, error: "A school was already created from that request." };
    }

    // the same person already runs a school of this name: most likely a second press
    const same = await db.from("schools").select("id").ilike("name", exactly(name));
    if (same.error) throw new Error(same.error.message);
    const sameIds = ((same.data ?? []) as { id: string }[]).map((s) => s.id);
    if (sameIds.length > 0) {
      // an account whose email is not confirmed yet is only invited (add-admin.ts), so both are read
      const [asked, runs] = await Promise.all([
        db
          .from("school_invites")
          .select("school_id")
          .ilike("email", exactly(adminEmail))
          .is("revoked_at", null)
          .in("school_id", sameIds)
          .limit(1),
        person
          ? db
              .from("school_members")
              .select("school_id")
              .eq("user_id", person.id)
              .in("school_id", sameIds)
              .limit(1)
          : null,
      ]);
      const unread = asked.error ?? runs?.error;
      if (unread) throw new Error(unread.message);
      if ((asked.data ?? []).length + (runs?.data ?? []).length > 0)
        return { ok: false, error: `${adminEmail} already runs a school called ${name}.` };
    }

    const elsewhere = person && (await atAnotherSchool(person.id, adminEmail, null));
    if (elsewhere) return { ok: false, error: elsewhere };
    const who = sure ? null : whoTheyAre(person, adminEmail);
    if (who) return { ok: false, error: `${who} Make them an administrator too?`, ask: true };

    const school = await db
      .from("schools")
      .insert({ name, free_until: until, ...(paid ? { paid_at: new Date().toISOString() } : {}) })
      .select("id")
      .single();
    if (school.error || !school.data) throw new Error(school.error?.message ?? "no school row");
    const schoolId = (school.data as { id: string }).id;

    const added = await addAdmin({ id: schoolId, name }, adminEmail, person?.id ?? null, admin);
    if (!added) {
      await db.from("schools").delete().eq("id", schoolId); // no school without its admin
      throw new Error("its admin could not be added");
    }
    told = added;

    if (request) {
      const linked = await db
        .from("marketing_leads")
        .update({ details: { ...request.details, schoolId } })
        .eq("id", request.id);
      if (linked.error) console.error("[schools] request not linked:", linked.error.message);
    }
  } catch (err) {
    console.error("[schools] create failed:", err instanceof Error ? err.message : err);
    return { ok: false, error: "Couldn't create the school. Try again." };
  }

  revalidatePath("/admin/schools");
  revalidatePath("/admin/leads");
  return {
    ok: true,
    message: `${name} is set up, ${paid ? "paid" : "free"} until ${formatLongDate(until)}. ${told}`,
  };
}
