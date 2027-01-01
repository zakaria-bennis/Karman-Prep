import "server-only";
/*
 * The way back from "I'm a parent" (account.ts). A student who tapped it by mistake had a parent account for good: the
 * parent portal, and "Use your student account" on their own parent's invite. An account without a child becomes a
 * student's again, and the links it sent stop working. One with a child or a payment stays what it is, and so does one
 * whose child has left but has a plan: whoever pays for it may be this parent.
 */
import { getPlan } from "@/lib/plans";
import { untypedAdmin } from "@/lib/school/db";

/** A parent account nothing hangs on yet. */
export async function parentUnused(clerkId: string): Promise<boolean> {
  const db = untypedAdmin();
  const { data: me, error } = await db
    .from("users")
    .select("id, role")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (error) throw error;
  if (me?.role !== "parent") return false;
  const [links, sent, seats, plan] = await Promise.all([
    db.from("parent_student_links").select("parent_user_id").eq("parent_user_id", me.id).limit(1),
    db
      .from("student_invites")
      .select("accepted_by_user_id")
      .eq("parent_user_id", me.id)
      .not("accepted_by_user_id", "is", null)
      .limit(20),
    // one only begun on Reserve is a form half filled in
    db
      .from("seat_reservations")
      .select("id")
      .or(`details->>buyer.eq.${clerkId},parent_clerk_ids.cs.{${clerkId}}`)
      .neq("status", "started")
      .limit(1),
    getPlan(clerkId),
  ]);
  for (const read of [links, sent, seats]) if (read.error) throw read.error;
  if (links.data?.length || seats.data?.length || plan.planId !== "free") return false;
  if (!sent.data?.length) return true;
  const { data: left, error: unread } = await db
    .from("users")
    .select("clerk_id")
    .in(
      "id",
      sent.data.map((r) => r.accepted_by_user_id)
    );
  if (unread) throw unread;
  const plans = await Promise.all((left ?? []).map((c) => getPlan(c.clerk_id)));
  return plans.every((p) => p.planId === "free");
}

/** True when the account is a student's now, also when it was one already. */
export async function becomeStudent(clerkId: string): Promise<boolean> {
  const db = untypedAdmin();
  if (await parentUnused(clerkId)) {
    // first the links: one opened later would connect a student to a student
    const { data: me, error: unread } = await db
      .from("users")
      .select("id")
      .eq("clerk_id", clerkId)
      .single();
    if (unread) throw unread;
    const { error: open } = await db
      .from("student_invites")
      .update({ revoked_at: new Date().toISOString(), student_label: null })
      .eq("parent_user_id", me.id)
      .is("accepted_at", null)
      .is("declined_at", null)
      .is("revoked_at", null);
    if (open) throw open;
    const { error } = await db
      .from("users")
      .update({ role: "student", onboarding_completed_at: null })
      .eq("clerk_id", clerkId)
      .eq("role", "parent");
    if (error) throw error;
    return true;
  }
  const { data, error } = await db
    .from("users")
    .select("role")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (error) throw error;
  return data?.role === "student";
}
