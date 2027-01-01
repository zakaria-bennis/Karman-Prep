/*
 * A Cohort seat opens two weeks before its first class with the deposit (founder, 2026-12-28), and a month
 * before it when paid in full (founder, 2026-12-30). A Pro plan or trial the student already has goes on until that moment and ends there, so nobody is without
 * Pro and nobody pays for both.
 *
 * How: the subscription's end is set to the opening (Stripe's `cancel_at`) as soon as the opening is known.
 * Stripe then renews it as usual, charges its last renewal only for the days left until that end, and
 * ends it by itself (docs.stripe.com/billing/subscriptions/cancel). Time already paid for past the opening
 * is not refunded, as for any plan the Cohort replaces (said before paying: deposit-line.ts).
 *
 * Kept in step by syncProWithCohort: after the deposit, on each portal load, and once a day. A class that
 * moves before the opening moves the end; a seat whose class has no day yet, or whose deposit was given
 * back, lets the plan renew again. The opening itself is kept last, after the plan's end is set, so the two
 * always name the same moment; a seat that has opened stays open (cohort-opening.ts). Once the Cohort is
 * open, a plan still running is ended by package-rules.ts (endKeptPlans).
 *
 * Left alone: a plan its payer already set to end (it bills no more, and renewing is their choice), and a
 * 12-month plan bought after the deposit (one payment, for time past the Cohort's SAT). Server only.
 */
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { getPlan } from "@/lib/plans";
import { depositRows, keepOpenings, type DepositRow } from "@/lib/plans/cohort-deposits";
import { createAdminClient } from "@/lib/supabase/server";
import { alertUntilSent } from "@/lib/billing/alerts";
import { notAtStripe } from "@/lib/billing/rules";
import { dropTermChange } from "@/lib/portal/next-term";
import { BILLING, ENDED, ENDS_WITH_COHORT, REPLACED } from "./renewing";

/** An environment without SITE_PASSWORD: getPlan reads only what was paid or granted. */
const PAID_ONLY = {} as const;
const db = () => createAdminClient();
const iso = (s: number | null | undefined) => (s ? new Date(s * 1000).toISOString() : null);

type Sub = {
  stripe_subscription_id: string;
  plan_id: string;
  billing_term: string | null;
  status: string;
  cancel_at: string | null;
};

/** The deposits on these terms behind a student's Cohort purchases, given back or not. */
async function depositsOf(studentClerkId: string): Promise<DepositRow[]> {
  const { data, error } = await db()
    .from("plan_grants")
    .select("source_ref")
    .eq("user_id", studentClerkId)
    .eq("source", "purchase")
    .eq("plan_id", "cohort");
  if (error) throw new Error(`the Cohort purchases could not be read: ${error.message}`);
  const refs = ((data ?? []) as { source_ref: string | null }[])
    .map((g) => g.source_ref)
    .filter((r): r is string => !!r);
  return refs.length ? depositRows(refs) : [];
}

/** The day a seat that is not open yet ends a 12-month plan begun before its deposit. Stripe keeps the plan's own
 *  end (it bills no more, so nothing is set there); package-rules.ts ends it that day. Null for every other. */
export async function seatEndsYear(
  studentClerkId: string,
  begunAt: number
): Promise<string | null> {
  const paid = (await depositsOf(studentClerkId)).map((d) => Date.parse(d.paid_at));
  if (!paid.length || begunAt >= Math.max(...paid)) return null;
  return (await getPlan(studentClerkId, undefined, undefined, PAID_ONLY)).cohortOpens?.at ?? null;
}

async function saveEnd(id: string, sub: Stripe.Subscription) {
  const end = sub.items?.data?.[0]?.current_period_end;
  const { error } = await db()
    .from("subscriptions")
    .update({
      cancel_at: iso(sub.cancel_at),
      ...(end ? { current_period_end: iso(end) } : {}),
    })
    .eq("stripe_subscription_id", id);
  // Stripe has it, and its webhook saves it too
  if (error) console.error("[cohort] a plan's end was not saved:", error.message);
}

async function sync(studentClerkId: string, deposits: readonly DepositRow[]): Promise<void> {
  const { data, error } = await db()
    .from("subscriptions")
    .select("stripe_subscription_id, plan_id, billing_term, status, cancel_at")
    .eq("user_id", studentClerkId);
  if (error) throw new Error(`subscriptions could not be read: ${error.message}`);
  const rows = ((data ?? []) as Sub[]).filter(
    (r) => BILLING.includes(r.status) && REPLACED.has(r.plan_id)
  );
  if (!rows.length) return;
  const plan = await getPlan(studentClerkId, undefined, undefined, PAID_ONLY);
  // the Cohort is open: package-rules.ts ends what is still running
  if (plan.planIds.includes("cohort")) return;
  const opens = plan.cohortOpens?.at ? Math.floor(Date.parse(plan.cohortOpens.at) / 1000) : null;
  const newest = deposits.reduce((a, b) => (Date.parse(b.paid_at) > Date.parse(a.paid_at) ? b : a));
  for (const row of rows) {
    // nothing to change, by our own record: Stripe is not asked on every portal load
    const saved = row.cancel_at ? Math.floor(Date.parse(row.cancel_at) / 1000) : null;
    if (saved === opens) continue;
    const sub = await stripe.subscriptions
      .retrieve(row.stripe_subscription_id)
      .catch((e: unknown) => {
        if (notAtStripe(e)) return null;
        throw e;
      });
    if (!sub || ENDED.has(sub.status)) continue;
    const ours = !!sub.metadata?.[ENDS_WITH_COHORT];
    if (!ours && (sub.cancel_at || sub.cancel_at_period_end)) continue;
    if (opens === null) {
      if (!ours) continue;
      await saveEnd(
        sub.id,
        await stripe.subscriptions.update(sub.id, {
          cancel_at: "",
          metadata: { [ENDS_WITH_COHORT]: "" },
        })
      );
      continue;
    }
    if (row.billing_term === "year" && sub.created * 1000 >= Date.parse(newest.paid_at)) continue;
    // Stripe sets no end on a plan with a change of length waiting on it
    await dropTermChange(sub);
    await saveEnd(
      sub.id,
      ours && sub.cancel_at === opens
        ? sub
        : await stripe.subscriptions.update(sub.id, {
            cancel_at: opens,
            proration_behavior: "none",
            metadata: { [ENDS_WITH_COHORT]: newest.checkout_session_id },
          })
    );
  }
}

/** Sets a student's Pro plan to end when their Cohort seat opens, or lets it renew again (see the top of
 *  this file). Safe to repeat, and one or two reads when there is nothing to do. Never throws: the founder
 *  is told, once a day per student, and it is tried again on the next load and the next day. */
export async function syncProWithCohort(studentClerkId: string): Promise<void> {
  try {
    const deposits = await depositsOf(studentClerkId);
    if (!deposits.length) return;
    await sync(studentClerkId, deposits);
    await keepOpenings(studentClerkId, deposits);
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    console.error(`[cohort] a Pro plan was not kept in step with the seat: ${why}`);
    const today = new Date().toISOString().slice(0, 10);
    await alertUntilSent(`pro-until-cohort:${studentClerkId}:${today}`, "pro-until-cohort", {
      subject: "A Cohort seat's opening was not saved",
      lines: [
        "A student holds a Cohort seat that is not open yet. The day it opens, or the end of a Pro plan they also pay for, could not be saved.",
        "It is tried again tomorrow and each time the student opens the portal. If this email keeps coming and they pay for Pro, set its end by hand in Stripe: two weeks before their first class with the deposit, one month before it when paid in full.",
        `Student ${studentClerkId}. ${why}`,
      ],
    }).catch(() => {});
  }
}

/** The students whose Cohort purchase came from this checkout. */
async function holdersOf(checkoutSessionIds: readonly string[]): Promise<string[]> {
  const { data, error } = await db()
    .from("plan_grants")
    .select("user_id")
    .eq("source", "purchase")
    .eq("plan_id", "cohort")
    .in("source_ref", [...checkoutSessionIds]);
  if (error) throw new Error(`the Cohort purchases could not be read: ${error.message}`);
  return [...new Set(((data ?? []) as { user_id: string }[]).map((g) => g.user_id))];
}

/** A deposit was given back: the Pro plan it had set to end renews again. Never throws (the daily job
 *  does it too). */
export async function freeProOf(checkoutSessionId: string): Promise<void> {
  try {
    if (!(await depositRows([checkoutSessionId])).length) return;
    for (const student of await holdersOf([checkoutSessionId])) await syncProWithCohort(student);
  } catch (e) {
    console.error("[cohort] a plan was not freed after a deposit was given back:", e);
  }
}

/** How long after its deposit a seat is still looked at: past the longest wait for a first class. */
const LOOK_BACK_DAYS = 300;

/** Daily: every such seat's student. A class that moved moves the end of their Pro; a seat that has opened
 *  ends a plan still running. Returns how many students were read. */
export async function sweepDeposits(now = new Date()): Promise<number> {
  const since = new Date(now.getTime() - LOOK_BACK_DAYS * 864e5).toISOString();
  const { data, error } = await db()
    .from("cohort_deposits")
    .select("checkout_session_id")
    .gte("paid_at", since)
    .order("paid_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(`the Cohort deposits could not be read: ${error.message}`);
  const refs = ((data ?? []) as { checkout_session_id: string }[]).map(
    (r) => r.checkout_session_id
  );
  const { endKeptPlans } = await import("./package-rules");
  const students = new Set<string>();
  // a hundred at a time keeps the address of each read short
  for (let i = 0; i < refs.length; i += 100)
    for (const student of await holdersOf(refs.slice(i, i + 100))) students.add(student);
  for (const student of students) {
    await endKeptPlans(student).catch((e) => console.error("[cohort] a kept plan did not end:", e));
    await syncProWithCohort(student);
  }
  return students.size;
}
