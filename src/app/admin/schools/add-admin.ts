import "server-only";
// Gives a school someone to run it: a person whose account has that confirmed email is its admin at once; anyone else
// is emailed an invite, and is its admin the first time they sign in with that email (lib/school/access.ts).
import { adminDb } from "@/lib/admin/plans";
import type { AdminUser } from "@/lib/auth/admin-guard";
import { provenEmail } from "@/lib/auth/proven-email";
import { sendInviteEmail } from "@/lib/school/email";
import { saveInvite } from "@/lib/school/invites";
import { tellRole } from "@/lib/school/member-news";
import { closeInvites } from "@/lib/school/teachers";

/** Why this person can't run it: one account opens one school (lib/school/access.ts), and they are at another that is
 *  open. Null when they can. */
export async function atAnotherSchool(
  userId: string,
  email: string,
  schoolId: string | null
): Promise<string | null> {
  const { data, error } = await adminDb()
    .from("school_members")
    .select("school_id, school:schools!school_members_school_id_fkey (name, closed_at)")
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  type School = { name: string; closed_at: string | null };
  const other = ((data ?? []) as { school_id: string; school: School | School[] | null }[])
    .filter((m) => m.school_id !== schoolId)
    .flatMap((m) => m.school ?? [])
    .find((s) => !s.closed_at);
  return other
    ? `${email} already has access to ${other.name}. An account can belong to one school only. Use another email address.`
    : null;
}

/** Someone who is a student or a parent here already, in words, to be read before they also run a school. Null for
 *  anyone else. */
export function whoTheyAre(
  u: { first_name?: string | null; last_name?: string | null; role?: string | null } | undefined,
  email: string
): string | null {
  if (u?.role !== "student" && u?.role !== "parent") return null;
  const name = [u.first_name, u.last_name].filter(Boolean).join(" ").trim();
  return `${email} is the ${u.role} account of ${name || "someone with no name yet"}.`;
}

/** Whether the account found by this email has it confirmed. */
async function theirs(userId: string, email: string): Promise<boolean> {
  const { data } = await adminDb().from("users").select("clerk_id").eq("id", userId).maybeSingle();
  return provenEmail((data as { clerk_id: string } | null)?.clerk_id, email);
}

/** What to tell the founder, or null when it could not be written. */
export async function addAdmin(
  school: { id: string; name: string },
  email: string,
  userId: string | null,
  by: AdminUser
): Promise<string | null> {
  if (userId && (await theirs(userId, email))) {
    const { error } = await adminDb()
      .from("school_members")
      .upsert(
        { school_id: school.id, user_id: userId, role: "admin" },
        { onConflict: "school_id,user_id" }
      );
    if (error) console.error("[schools] admin not added:", error.message);
    if (error) return null;
    // the school may have invited them already: they are in now, and no longer waited for
    await closeInvites(school.id, email);
    await tellRole(userId, { from: "Karman support", school, admin: true });
    return `${email} is now an administrator. They sign in at karmanprep.com/school.`;
  }
  const saved = await saveInvite({
    schoolId: school.id,
    email,
    role: "admin",
    byUserId: by.userId,
  });
  if (!saved) return null;
  const sent = await sendInviteEmail(email, {
    from: "Karman support",
    school: school.name,
    role: saved.role,
  });
  const went = sent
    ? `An invite was sent to ${email}.`
    : `The invite is saved, but the email was not sent. Ask ${email} to sign up at karmanprep.com/school with that address.`;
  return userId
    ? `${went} They are not an administrator yet: that email is not confirmed on their account, or it could not be checked. The invite waits until they sign in at karmanprep.com/school with that email confirmed.`
    : went;
}
