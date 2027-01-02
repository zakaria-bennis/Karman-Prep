// The Pro plans a student's own or parent's card still pays for, by the names a family reads before a seat or a package
// ends them (package-rules.ts, deposit-line.ts). Server only.
import { isPayer } from "@/lib/billing-portal/stripe";
import type { PlanId } from "@/lib/plans/catalog";
import { YEAR_PRO, YEAR_UNPAID } from "@/lib/plans/opening-words";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { createAdminClient } from "@/lib/supabase/server";
import { BILLING, REPLACED } from "./renewing";

/** The names of the student's Pro plans that bill. `until`: leaves out one that ends by itself before that day.
 *  Throws when they cannot be read. */
export async function billedPlanNames(studentClerkId: string, until?: Date): Promise<string[]> {
  const { data, error } = await createAdminClient()
    .from("subscriptions")
    .select("plan_id, status, billing_term, cancel_at_period_end, current_period_end")
    .eq("user_id", studentClerkId);
  if (error) throw new Error(`subscriptions could not be read: ${error.message}`);
  const over = (r: { cancel_at_period_end?: boolean | null; current_period_end?: string | null }) =>
    !!until &&
    !!r.cancel_at_period_end &&
    !!r.current_period_end &&
    new Date(r.current_period_end) < until;
  return [
    ...new Set(
      (
        (data ?? []) as {
          plan_id: string;
          status: string;
          billing_term?: string | null;
          cancel_at_period_end?: boolean | null;
          current_period_end?: string | null;
        }[]
      )
        .filter((r) => !over(r) && BILLING.includes(r.status) && REPLACED.has(r.plan_id))
        .map((r) =>
          r.billing_term !== "year"
            ? (PLAN_NAMES[r.plan_id as PlanId] ?? r.plan_id)
            : until && r.status === "trialing"
              ? YEAR_UNPAID
              : YEAR_PRO
        )
    ),
  ];
}

/** Whether someone else pays for a Pro plan of this student that bills. False when Stripe does not say. */
export async function billedByAnother(studentClerkId: string): Promise<boolean> {
  const db = createAdminClient();
  const [subs, who] = await Promise.all([
    db
      .from("subscriptions")
      .select("plan_id, status, stripe_customer_id")
      .eq("user_id", studentClerkId),
    db.from("users").select("email").eq("clerk_id", studentClerkId).maybeSingle(),
  ]);
  type Row = { plan_id: string; status: string; stripe_customer_id: string | null };
  const customers = ((subs.data ?? []) as Row[]).flatMap((r) =>
    BILLING.includes(r.status) &&
    REPLACED.has(r.plan_id) &&
    r.stripe_customer_id?.startsWith("cus_")
      ? [r.stripe_customer_id]
      : []
  );
  const own = { clerkId: studentClerkId, email: who.data?.email ?? null };
  const theirs = await Promise.all(customers.map((c) => isPayer(c, own).catch(() => true)));
  return theirs.includes(false);
}
