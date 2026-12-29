"use server";

/*
 * Settings, Plan and billing: how the student's plan is held and until when, read when the folder
 * opens (the same sources the plan gate reads: Stripe plans and plan grants). Billing itself stays
 * Stripe's: checkout (/checkout/start) and the customer portal (/api/stripe/portal) are unchanged.
 */
import {
  getPlan,
  setTesterPlan,
  TesterSwitchOffError,
  testerPlanInputSchema,
  testerSwitchOn,
  type TesterPlanId,
} from "@/lib/plans";
import { mayUseTesterSwitch } from "@/lib/plans/tester";
import { PREVIEW, portalDb, viewedStudent, type Failure } from "./own-student";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { isDevAuthBypassActive, safeAuth } from "@/lib/auth/dev-auth";
import type { PlanState } from "./settings-rules";
import { emptySchema } from "./settings-schemas";
import { packageReceipts } from "@/lib/checkout/package-receipts";
import type { UntypedAdmin } from "@/lib/school/db";
import { pickSubscription } from "@/lib/billing/subscription-pick";
import { holdsCohort } from "@/lib/checkout/cohort-now";
import { packageSaleEndsFor } from "@/lib/checkout/package-rules";
import { hoursOffer } from "@/lib/checkout/sale-window";

/** Renewing plans that still hold the student (start-checkout.ts refuses a second one). */
const LIVE = new Set(["active", "trialing", "past_due", "paused", "incomplete"]);

/** The Cohort check, given at most `ms`; unsure means no offer (checkout would refuse too). */
async function cohortWithin(clerkId: string, ms: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      holdsCohort(clerkId).catch(() => true),
      new Promise<boolean>((done) => {
        timer = setTimeout(() => done(true), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function actionPlanState(
  input: unknown
): Promise<({ ok: true } & PlanState) | Failure> {
  if (!emptySchema.safeParse(input).success) return { ok: false, error: "Try that again." };
  const who = await viewedStudent();
  if (!who.ok) return who;
  try {
    const [resolved, subs, receipts, onCohort] = await Promise.all([
      getPlan(who.student.clerkId),
      portalDb()
        .from("subscriptions")
        .select("status, stripe_customer_id")
        .eq("user_id", who.student.clerkId)
        .order("created_at", { ascending: false }),
      // the packages this student paid for themself: payer only (package-receipts.ts)
      process.env.STRIPE_SECRET_KEY
        ? Promise.race([
            packageReceipts(
              portalDb() as unknown as UntypedAdmin,
              who.student.clerkId,
              who.student.clerkId
            ).catch(() => []),
            new Promise<[]>((done) => setTimeout(() => done([]), 5000)),
          ])
        : Promise.resolve([]),
      // the same check checkout refuses with; unsure means no offer (checkout would refuse too)
      // Stripe can be read here (a paused seat's checkout): no longer than the receipts may take
      cohortWithin(who.student.clerkId, 5000),
    ]);
    // a package is sold only while the SAT date is ahead, as checkout opens it; unsure means no
    // offer and no notice (founder, 2026-12-08). The "has passed" line only once it has: on the SAT
    // day itself, and in the last half hour before it, no offer and no line.
    const ends = await packageSaleEndsFor(who.student.clerkId).catch(() => undefined);
    const offer = hoursOffer(onCohort, ends, new Date());
    const rows = (subs.data ?? []) as { status: string; stripe_customer_id: string | null }[];
    const source = resolved.sources.find((s) => s.planId === resolved.planId) ?? null;
    return {
      ok: true,
      planId: resolved.planId,
      source: source?.kind ?? null,
      endsAt: source?.endsAt ?? null,
      ...(resolved.cohortOpens ? { cohortOpens: resolved.cohortOpens } : {}),
      status: source?.kind === "subscription" ? (pickSubscription(rows)?.status ?? null) : null,
      hasBilling: rows.some((r) => Boolean(r.stripe_customer_id)),
      renewing: rows.some((r) => LIVE.has(r.status)),
      hoursOffered: offer === "open",
      hoursNotice: offer === "sat-date" ? "sat-date" : null,
      receipts: receipts.map(({ id, at, cents, label, receiptUrl }) => ({
        id,
        at,
        cents,
        label,
        receiptUrl,
      })),
      // the switch shows only to staff and stand-in accounts (tester.ts)
      testing: testerSwitchOn() && mayUseTesterSwitch(who.student.role, who.student.clerkId),
      testAccount: isDevAuthBypassActive() ? ((await safeAuth()).userId ?? null) : undefined,
      testAccounts: isDevAuthBypassActive()
        ? await (await import("@/lib/auth/test-accounts-list")).testAccounts()
        : undefined,
    };
  } catch (e) {
    console.error("[settings] plan read failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Your plan didn't load. Try again in a moment." };
  }
}

/*
 * The testing switch (founder, 2026-11-23): while the site lock is on, staff and stand-in accounts
 * pick any of the five plans and have it at once, on the server too (since 2026-11-28 nobody else:
 * an account that bought nothing gets the Free portal; tester.ts). The choice is saved with their account
 * (src/lib/plans/tester.ts). Stripe is never called. With the lock off it is refused.
 */
export async function actionSetTesterPlan(
  input: unknown
): Promise<{ ok: true; planId: TesterPlanId } | Failure> {
  const parsed = testerPlanInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Pick one of the five plans." };
  if (!testerSwitchOn()) return { ok: false, error: "The testing switch is off." };
  // the signed-in account itself (an admin is not a student account, so ownStudent would refuse it)
  const { userId } = await safeAuth();
  if (!userId) return { ok: false, error: "Sign in again to make changes." };
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
  if (isImpersonating) return { ok: false, error: PREVIEW };
  const { data: me } = await portalDb()
    .from("users")
    .select("role")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (!mayUseTesterSwitch((me as { role: string | null } | null)?.role ?? null, clerkId))
    return { ok: false, error: "The testing switch is for Karman staff." };
  try {
    const plan = await setTesterPlan(clerkId, parsed.data);
    return { ok: true, planId: plan.planId as TesterPlanId };
  } catch (e) {
    if (e instanceof TesterSwitchOffError)
      return { ok: false, error: "The testing switch is off." };
    console.error("[settings] tester plan save failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "That didn't switch. Try again in a moment." };
  }
}
