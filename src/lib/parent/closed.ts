import "server-only";
// A parent deleted their sign-in: the invites still open and their place on a seat end with it, so nothing connects
// them again later. Safe to run again.
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";

export async function closeParentInvites(
  parent: { userId: string; clerkId: string },
  db: UntypedAdmin = untypedAdmin(),
  now = new Date()
): Promise<void> {
  const revoked_at = now.toISOString();
  const [asked, sent, seats] = await Promise.all([
    // a student's invite they had opened, waiting for the student's yes
    db
      .from("parent_invites")
      .update({ revoked_at })
      .eq("claimed_by_user_id", parent.userId)
      .is("accepted_at", null)
      .is("declined_at", null)
      .is("revoked_at", null),
    // a link they made for a student
    db
      .from("student_invites")
      .update({ revoked_at, student_label: null })
      .eq("parent_user_id", parent.userId)
      .is("accepted_at", null)
      .is("declined_at", null)
      .is("revoked_at", null),
    db
      .from("seat_reservations")
      .select("id, parent_clerk_ids")
      .contains("parent_clerk_ids", [parent.clerkId]),
  ]);
  const error = asked.error ?? sent.error ?? seats.error;
  if (error) throw new Error(`parent closed: ${error.message}`);
  for (const s of (seats.data ?? []) as { id: string; parent_clerk_ids: string[] }[]) {
    const left = await db
      .from("seat_reservations")
      .update({ parent_clerk_ids: s.parent_clerk_ids.filter((id) => id !== parent.clerkId) })
      .eq("id", s.id);
    if (left.error) throw new Error(`parent closed: ${left.error.message}`);
  }
}
