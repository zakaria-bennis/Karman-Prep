import "server-only";
/*
 * An invite to a school, kept for the person's first visit (access.ts takes it up): from the school's own admin
 * (school/admin-actions.ts) or from the founder, for a school's admin (admin/schools). Who may invite is
 * checked by the caller, and so is what is said when it cannot be kept.
 */
import { exactly } from "@/lib/db/exact-email";
import { untypedAdmin } from "@/lib/school/db";

export type SchoolRole = "admin" | "teacher";
/** How long an invite can be used, as the table gives a new one. */
const INVITE_DAYS = 14;
export const inviteEnds = () => new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString();

/** Keeps one, or starts the days over of the one that is open for this email. That one keeps the role it was made
 *  with, but a teacher's becomes an admin's when an admin is asked for. Null when it could not be saved. */
export async function saveInvite(p: {
  schoolId: string;
  /** Lower case. */
  email: string;
  role: SchoolRole;
  byUserId: string;
}): Promise<{ role: SchoolRole; again: boolean } | null> {
  const open = (changes: Record<string, string>) =>
    untypedAdmin()
      .from("school_invites")
      .update(changes)
      .eq("school_id", p.schoolId)
      .ilike("email", exactly(p.email))
      .is("accepted_at", null)
      .is("revoked_at", null);
  // an expired invite still holds the one open slot per email: close it so a new one can be sent
  const now = new Date().toISOString();
  await open({ revoked_at: now }).lte("expires_at", now);
  const { error } = await untypedAdmin().from("school_invites").insert({
    school_id: p.schoolId,
    email: p.email,
    role: p.role,
    invited_by_user_id: p.byUserId,
  });
  if (!error) return { role: p.role, again: false };
  if (error.code !== "23505") {
    console.error("[school] invite failed", error.message);
    return null;
  }
  const { data, error: unsaved } = await open({
    expires_at: inviteEnds(),
    ...(p.role === "admin" ? { role: p.role } : {}),
  }).select("role");
  const invite = data?.[0] as { role: SchoolRole } | undefined;
  if (unsaved || !invite) {
    console.error("[school] invite not sent again", unsaved?.message);
    return null;
  }
  return { role: invite.role, again: true };
}
