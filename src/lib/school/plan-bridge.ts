import "server-only";
/*
 * Gives each seated student Pro, without the extras (GIVEN_PRO in offer.ts), and takes it back when they leave
 * the school's last class. It writes the pricing session's `plan_grants` row in exactly the
 * shape its `grantPlan({ userId, planId: "practice", source: "school", sourceRef })` stores
 * (src/lib/plans on claude/overnight-pricing-938360): user_id is the Clerk id, source_ref is
 * the school id, so one grant covers a student in several classes of one school.
 *
 * Merge note: once src/lib/plans is on the branch, swap both bodies for
 * `grantPlan(...)` and `revokeGrant({ source: "school", sourceRef, userId })`.
 * Until its migration is applied, a missing plan_grants table is logged, never thrown: the
 * seat is still recorded and the grant follows when the table exists.
 */
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import { endOfDayEverywhere } from "@/lib/billing/rules";
import { SCHOOL_PLAN } from "@/lib/marketing/offer";
import { renewalIsSet } from "./terms";

type Admin = UntypedAdmin;

export type GrantOutcome = "granted" | "revoked" | "kept" | "plans-not-installed";

function missingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST205" || error.code === "42P01" || /plan_grants/.test(error.message ?? "")
  );
}

/**
 * When a new seat's plan ends: the school's paid time, as its other seats already carry it (the
 * webhook sets it on every seat when the renewal changes: billing/stripe-events.ts), and never
 * before the end of the free year (founder, 2026-11-29: a school seat's plan must end). `over` once
 * that has passed, unless the school renews: then it is between two payments, as in
 * free_questions_from. A read that fails throws: it is never taken for a plan without an end.
 */
export async function schoolTime(
  schoolId: string,
  supabase: Admin = untypedAdmin()
): Promise<{ endsAt: string; over: boolean }> {
  const { data: school, error } = await supabase
    .from("schools")
    .select("free_until, billing_status")
    .eq("id", schoolId)
    .single();
  if (error) throw error;
  const freeEnd = endOfDayEverywhere(school.free_until as string);
  const { data: seats, error: unread } = await supabase
    .from("plan_grants")
    .select("expires_at")
    .eq("source", "school")
    .eq("source_ref", schoolId)
    .is("revoked_at", null)
    .not("expires_at", "is", null)
    .order("expires_at", { ascending: false })
    .limit(1);
  if (unread && !missingTable(unread)) throw unread;
  const latest = (seats?.[0]?.expires_at as string | undefined) ?? null;
  const endsAt = latest && Date.parse(latest) > Date.parse(freeEnd) ? latest : freeEnd;
  const over = !renewalIsSet(school.billing_status as string) && Date.parse(endsAt) <= Date.now();
  return { endsAt, over };
}

export async function grantSchoolPractice(
  input: { studentClerkId: string; schoolId: string },
  supabase: Admin = untypedAdmin()
): Promise<GrantOutcome> {
  const row = {
    user_id: input.studentClerkId,
    plan_id: SCHOOL_PLAN.studentPlan,
    source: "school",
    source_ref: input.schoolId,
    revoked_at: null,
    expires_at: (await schoolTime(input.schoolId, supabase)).endsAt,
  };
  const { error } = await supabase
    .from("plan_grants")
    .upsert(row, { onConflict: "source,source_ref,user_id" });
  if (missingTable(error)) {
    console.warn("[school] plan_grants is not installed yet; seat recorded without a grant");
    return "plans-not-installed";
  }
  if (error) throw error;
  return "granted";
}

/** Revokes the school's grant unless the student still sits in another of its classes. */
export async function revokeSchoolPracticeIfUnseated(
  input: { studentClerkId: string; studentUserId: string; schoolId: string },
  supabase: Admin = untypedAdmin()
): Promise<GrantOutcome> {
  const { count, error: seatError } = await supabase
    .from("school_seats")
    .select("id", { count: "exact", head: true })
    .eq("school_id", input.schoolId)
    .eq("student_user_id", input.studentUserId)
    .is("removed_at", null);
  if (seatError) throw seatError;
  if ((count ?? 0) > 0) return "kept";
  const { error } = await supabase
    .from("plan_grants")
    .update({ revoked_at: new Date().toISOString() })
    .eq("source", "school")
    .eq("source_ref", input.schoolId)
    .eq("user_id", input.studentClerkId)
    .is("revoked_at", null);
  if (missingTable(error)) {
    console.warn("[school] plan_grants is not installed yet; nothing to revoke");
    return "plans-not-installed";
  }
  if (error) throw error;
  return "revoked";
}
