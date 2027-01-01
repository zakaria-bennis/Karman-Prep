import "server-only";
/*
 * The way back from "I'm a parent" (account.ts). A student who tapped it by mistake had a parent account for good: the
 * parent portal, and "Use your student account" on their own parent's invite. An account that has done nothing yet as
 * a parent becomes a student's again; one with a child, an invite sent or a payment stays what it is.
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
    db.from("student_invites").select("id").eq("parent_user_id", me.id).limit(1),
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
  return ![links, sent, seats].some((read) => read.data?.length) && plan.planId === "free";
}

/** True when the account is a student's now, also when it was one already. */
export async function becomeStudent(clerkId: string): Promise<boolean> {
  const db = untypedAdmin();
  if (await parentUnused(clerkId)) {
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
