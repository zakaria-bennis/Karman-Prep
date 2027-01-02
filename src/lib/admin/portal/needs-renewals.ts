import "server-only";
/*
 * The Stripe payment he still has to move (./needs.ts). An approved guarantee claim adds free Pro from the
 * day the Pro they paid for runs out (pro-guarantee/store.ts decideClaim); when that Pro renews, Stripe
 * charges on that same day unless he moves the payment there. Karman reads whether he did.
 */
import { LIVE_SUBSCRIPTION_STATUSES } from "@/lib/billing/subscription-pick";
import { readAllCounted, readByIds } from "@/lib/db/read-all";
import { PRO_PLAN } from "@/lib/marketing/offer";
import { stripeDashboardUrl, stripeTestMode } from "../stripe-link";
import { adb, DAY, fullName, namesApart } from "./db";
import { day, facts, must, peopleBy } from "./needs-read";
import type { Need } from "./needs-types";

export interface Renewing {
  status: string;
  billing_term: string;
  cancel_at_period_end: boolean;
  current_period_end: string | null;
  trial_end: string | null;
  created_at: string;
}

/** Whether Stripe would still charge them for the free time: the plan renews, it is the one they had when
 *  the claim was approved, and its next payment was not moved past the free time. Stripe moves a payment
 *  by a trial's end; once the first day of the free time is here, a later period can also be the charge
 *  itself, so then only the trial's end counts. */
export function stillCharges(
  sub: Renewing,
  free: { from: string; until: string; approved: string },
  now: number
): boolean {
  if (!LIVE_SUBSCRIPTION_STATUSES.has(sub.status) || sub.cancel_at_period_end) return false;
  // the 12-month plan is one payment
  if (sub.billing_term === "year") return false;
  if (Date.parse(sub.created_at) > Date.parse(free.approved)) return false;
  const past = (at: string | null) => !!at && Date.parse(at) >= Date.parse(free.until) - 2 * DAY;
  if (past(sub.trial_end)) return false;
  return !(now < Date.parse(free.from) && past(sub.current_period_end));
}

export async function paymentsToMove(now: number): Promise<Need[]> {
  const db = adb();
  const claims = await readAllCounted<{
    id: string;
    student_clerk_id: string;
    decided_at: string | null;
  }>((from, to, count) =>
    db
      .from("pro_guarantee_claims")
      .select("id, student_clerk_id, decided_at", count)
      .eq("status", "paid")
      .eq("remedy", "pro-months")
      .order("id")
      .range(from, to)
  );
  if (!claims.length) return [];
  const students = [...new Set(claims.map((c) => c.student_clerk_id))];
  const [grants, subs, who] = await Promise.all([
    readByIds(
      claims.map((c) => `pro-guarantee:${c.id}`),
      (some) =>
        must<{ source_ref: string; starts_at: string; expires_at: string | null }>(
          db
            .from("plan_grants")
            .select("source_ref, starts_at, expires_at")
            .is("revoked_at", null)
            .in("source_ref", some)
        )
    ),
    readByIds(students, (some) =>
      must<Renewing & { user_id: string; stripe_subscription_id: string }>(
        db
          .from("subscriptions")
          .select(
            "user_id, stripe_subscription_id, status, billing_term, cancel_at_period_end, current_period_end, trial_end, created_at"
          )
          .eq("plan_id", PRO_PLAN.id)
          .in("user_id", some)
      )
    ),
    peopleBy("clerk_id", students),
  ]);
  const names = namesApart(who.values());
  return claims.flatMap((c): Need[] => {
    const free = grants.find((g) => g.source_ref === `pro-guarantee:${c.id}`);
    const person = who.get(c.student_clerk_id);
    if (!free?.expires_at || !person || !c.decided_at) return [];
    // no paid Pro was running, so the free time began at once and there is no payment to move
    if (Date.parse(free.starts_at) <= Date.parse(c.decided_at) + 60_000) return [];
    const until = free.expires_at;
    const sub = subs.find(
      (s) =>
        s.user_id === c.student_clerk_id &&
        stillCharges(s, { from: free.starts_at, until, approved: c.decided_at! }, now)
    );
    if (!sub) return [];
    const passed = Date.parse(free.starts_at) < now;
    return [
      {
        kind: "renewal",
        id: `renewal:${c.id}`,
        title: names.get(person.id) ?? fullName(person),
        detail: passed
          ? `May have paid on ${day(free.starts_at)} for their free Pro`
          : `Pays on ${day(free.starts_at)}, though their Pro is free then`,
        at: c.decided_at,
        late: Date.parse(free.starts_at) - now < 7 * DAY,
        said: passed
          ? "Their guarantee claim gave them free Pro from that day. Look in Stripe: refund that payment if it was taken, and move the next one."
          : `Their guarantee claim gave them free Pro. In Stripe, move that payment to ${day(until)}, or they pay for the free time.`,
        facts: facts([["Free until", day(until)]]),
        stripe: stripeDashboardUrl(sub.stripe_subscription_id, stripeTestMode()),
        person: person.id,
      },
    ];
  });
}
