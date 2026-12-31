import "server-only";
// A parent deleted their sign-in: the invites still open end with it, so nothing connects them again later. A seat keeps
// their id, since deleting their data finds the seat by it (erase_person); they just no longer count on it.
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";

export async function closeParentInvites(
  userId: string,
  db: UntypedAdmin = untypedAdmin(),
  now = new Date()
): Promise<void> {
  const revoked_at = now.toISOString();
  const [asked, sent] = await Promise.all([
    // a student's invite they had opened, waiting for the student's yes
    db
      .from("parent_invites")
      .update({ revoked_at })
      .eq("claimed_by_user_id", userId)
      .is("accepted_at", null)
      .is("declined_at", null)
      .is("revoked_at", null),
    // a link they made for a student
    db
      .from("student_invites")
      .update({ revoked_at, student_label: null })
      .eq("parent_user_id", userId)
      .is("accepted_at", null)
      .is("declined_at", null)
      .is("revoked_at", null),
  ]);
  const error = asked.error ?? sent.error;
  if (error) throw new Error(`parent closed: ${error.message}`);
}

/** Those of a seat's parents who still have a sign-in, asked of Clerk. */
export async function stillOpen(clerkIds: readonly string[]): Promise<string[]> {
  if (clerkIds.length === 0) return [];
  const { clerkClient } = await import("@clerk/nextjs/server");
  const { data } = await (
    await clerkClient()
  ).users.getUserList({ userId: [...clerkIds], limit: clerkIds.length });
  const open = new Set(data.map((u) => u.id));
  return clerkIds.filter((id) => open.has(id));
}
