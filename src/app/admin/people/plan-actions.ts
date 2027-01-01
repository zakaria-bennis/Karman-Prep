"use server";

// ============================================================
// Server actions: comp a plan, end a comp, and change a Stripe
// TEST subscription's term (Pro is the one plan with terms). Each action Zod-validates its input,
// checks the admin role on the server, and returns a plain
// message. Nothing here throws to the page.
// ============================================================

import { dropTermChange } from "@/lib/portal/next-term";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { logAbout, logPlanGiven } from "@/lib/admin/portal/act-log";
import { centralMoment } from "@/lib/admin/portal/workshop-rules";
import { stripe } from "@/lib/integrations/stripe/client";
import { BILLING_TERMS, findStripePrice } from "@/lib/integrations/stripe/prices";
import { isStripeTestKey } from "@/lib/scholarship/payout";
import {
  COMPS_MISSING_MESSAGE,
  PLAN_LABEL,
  adminDb,
  isMissingTable,
  toPlanId,
} from "@/lib/admin/plans";

export type PlanActionResult = { ok: true; message?: string } | { ok: false; error: string };

class PlanActionError extends Error {}

/** "February 1, 2027", from the day he picked. */
const lastDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });

const PATH = "/admin/people";

async function run(fn: (admin: AdminUser) => Promise<string>): Promise<PlanActionResult> {
  try {
    const admin = await requireAdmin();
    const message = await fn(admin);
    revalidatePath(PATH, "layout");
    return { ok: true, message };
  } catch (err) {
    if (err instanceof PlanActionError || err instanceof AdminRequiredError) {
      return { ok: false, error: err.message };
    }
    console.error("[admin/plans]", err);
    return { ok: false, error: "Something went wrong. Nothing was changed." };
  }
}

function invalid(error: { issues: { message: string }[] }): PlanActionResult {
  return { ok: false, error: error.issues[0]?.message ?? "Check the form and try again." };
}

const compSchema = z.object({
  userId: z.guid(),
  planId: z.enum(["practice", "pro"]),
  endsOn: z.union([z.literal(""), z.iso.date()]).optional(),
  reason: z
    .string()
    .trim()
    .min(3, "Add a short reason.")
    .max(200, "Keep the reason under 200 characters."),
});

/** Grants Pro for free (plan_grants, source 'admin'), whole or as a school or a tutor gives it. */
export async function actionCompPlan(input: unknown): Promise<PlanActionResult> {
  const v = compSchema.safeParse(input);
  if (!v.success) return invalid(v.error);
  return run(async (admin) => {
    const { userId, planId, endsOn, reason } = v.data;
    // through the end of that day where the founder is
    const ends = endsOn ? centralMoment(endsOn, "23:59") : null;
    const expiresAt = ends === null ? null : new Date(ends + 59_000).toISOString();
    if (expiresAt && Date.parse(expiresAt) <= Date.now()) {
      throw new PlanActionError("Pick an end date in the future, or leave it empty.");
    }
    const db = adminDb();
    const { data: user, error: userError } = await db
      .from("users")
      .select("id, clerk_id")
      .eq("id", userId)
      .maybeSingle();
    if (userError) throw new PlanActionError(`Couldn't read the user: ${userError.message}`);
    const clerkId = (user as { clerk_id?: string | null } | null)?.clerk_id;
    if (!clerkId)
      throw new PlanActionError("This user has no sign-in id yet, so a plan can't be given yet.");

    // One admin row per (admin, user): a second comp from the same admin
    // replaces the first and clears any end, as the unique index expects.
    const { error } = await db.from("plan_grants").upsert(
      {
        user_id: clerkId,
        plan_id: planId,
        source: "admin",
        source_ref: admin.userId,
        sponsor_user_id: null,
        starts_at: new Date().toISOString(),
        expires_at: expiresAt,
        revoked_at: null,
      },
      { onConflict: "source,source_ref,user_id" }
    );
    if (error) {
      if (isMissingTable(error)) throw new PlanActionError(COMPS_MISSING_MESSAGE);
      throw new PlanActionError(`The plan wasn't saved: ${error.message}`);
    }
    // plan_grants has no reason column: the reason is kept in the admin's log, and shown on their page
    await logPlanGiven(admin, userId, PLAN_LABEL[planId], endsOn ? lastDay(endsOn) : null, reason);
    return `${PLAN_LABEL[planId]} given${endsOn ? `, through ${lastDay(endsOn)}` : ", with no end date"}.`;
  });
}

const endSchema = z.object({ grantId: z.guid() });

/** Ends a plan an admin gave, now (revoked_at). Purchases and school seats are left alone. */
export async function actionEndComp(input: unknown): Promise<PlanActionResult> {
  const v = endSchema.safeParse(input);
  if (!v.success) return invalid(v.error);
  return run(async (admin) => {
    const { data, error } = await adminDb()
      .from("plan_grants")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", v.data.grantId)
      .eq("source", "admin")
      .is("revoked_at", null)
      .select("id, user_id, plan_id");
    if (error) {
      if (isMissingTable(error)) throw new PlanActionError(COMPS_MISSING_MESSAGE);
      throw new PlanActionError(`The plan wasn't ended: ${error.message}`);
    }
    if (!data || data.length === 0) throw new PlanActionError("That plan has already ended.");
    const ended = data[0] as { user_id: string; plan_id: unknown };
    const planId = toPlanId(ended.plan_id);
    const plan = planId ? PLAN_LABEL[planId] : "The plan";
    await logAbout(
      admin,
      "plan ended",
      { clerk: ended.user_id },
      (name) => `Ended the ${planId ? PLAN_LABEL[planId] : "plan"} given to ${name}`
    );
    return `${plan} ended.`;
  });
}

const changeSchema = z.object({
  subscriptionId: z.guid(),
  planId: z.literal("pro"),
  term: z.enum(BILLING_TERMS),
});

const TERM_LABEL = {
  month: "billed every month",
  quarter: "billed every 3 months",
  year: "one payment for 12 months",
} as const;

function stripeCode(err: unknown): { code?: string; statusCode?: number; message: string } {
  const e = err as { code?: string; statusCode?: number; message?: string };
  return { code: e?.code, statusCode: e?.statusCode, message: e?.message ?? String(err) };
}

async function retrieveSubscription(stripeId: string) {
  try {
    return await stripe.subscriptions.retrieve(stripeId);
  } catch (err) {
    const e = stripeCode(err);
    if (e.code === "resource_missing" || e.statusCode === 404) {
      throw new PlanActionError(
        `Stripe has no subscription ${stripeId}. Seeded rows use made-up ids. Only a real test checkout can change plan.`
      );
    }
    throw new PlanActionError(`Stripe didn't answer: ${e.message}`);
  }
}

/** Swaps a Stripe TEST subscription to Pro on another term, by price lookup key. */
export async function actionChangePlan(input: unknown): Promise<PlanActionResult> {
  const v = changeSchema.safeParse(input);
  if (!v.success) return invalid(v.error);
  return run(async (admin) => {
    if (!isStripeTestKey(process.env.STRIPE_SECRET_KEY)) {
      throw new PlanActionError(
        "Plan changes run in Stripe test mode only. This server doesn't have a Stripe test key."
      );
    }
    const { subscriptionId, planId, term } = v.data;
    const db = adminDb();
    const { data: row, error: rowError } = await db
      .from("subscriptions")
      .select("*")
      .eq("id", subscriptionId)
      .maybeSingle();
    if (rowError) throw new PlanActionError(`Couldn't read the subscription: ${rowError.message}`);
    const local = row as Record<string, unknown> | null;
    if (!local) throw new PlanActionError("That subscription isn't in the database anymore.");
    const stripeId =
      typeof local.stripe_subscription_id === "string" ? local.stripe_subscription_id : "";
    if (!stripeId.startsWith("sub_")) {
      throw new PlanActionError(
        "This subscription has no Stripe id, so there's nothing to change."
      );
    }

    const sub = await retrieveSubscription(stripeId);
    if (sub.status === "canceled" || sub.status === "incomplete_expired") {
      throw new PlanActionError("This subscription has ended in Stripe, so it can't change plan.");
    }
    const item = sub.items.data[0];
    if (!item) throw new PlanActionError("This Stripe subscription has no item to change.");

    const lookupKey = findStripePrice(planId, term)?.lookupKey;
    if (!lookupKey) throw new PlanActionError("Pro isn't sold on that term.");
    let priceId: string | undefined;
    try {
      const prices = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
      priceId = prices.data[0]?.id;
    } catch (err) {
      throw new PlanActionError(`Stripe didn't answer: ${stripeCode(err).message}`);
    }
    if (!priceId) {
      throw new PlanActionError(`Stripe has no active price with the lookup key ${lookupKey} yet.`);
    }
    const label = `${PLAN_LABEL[planId]}, ${TERM_LABEL[term]}`;
    if (item.price.id !== priceId) {
      try {
        // A 12-month plan carries the end of its own 12 months (billing/year-plan.ts, set by the
        // webhook). Leaving it for a plan that renews takes that end away; coming to it takes an older
        // end away, which would cut the 12 months short. An end set in the free days is the family's.
        const year = findStripePrice(planId, "year")?.lookupKey;
        const stale =
          sub.status !== "trialing" && (term === "year" || item.price.lookup_key === year);
        // a length its payer had chosen for the next payment gives way to this one
        await dropTermChange(sub);
        await stripe.subscriptions.update(sub.id, {
          items: [{ id: item.id, price: priceId }],
          ...(!stale
            ? {}
            : sub.cancel_at_period_end
              ? { cancel_at_period_end: false }
              : sub.cancel_at
                ? { cancel_at: "" }
                : {}),
        });
      } catch (err) {
        throw new PlanActionError(`Stripe refused the change: ${stripeCode(err).message}`);
      }
      const was = BILLING_TERMS.find((t) => t === local.billing_term);
      await logAbout(
        admin,
        "billing changed",
        { clerk: String(local.user_id ?? "") },
        (name) =>
          `Changed the Pro of ${name}${was ? ` from ${TERM_LABEL[was]}` : ""} to ${TERM_LABEL[term]}`
      );
    }

    if (!("plan_id" in local)) {
      return `Stripe now bills ${label}. The local row will update when the pricing migration lands.`;
    }
    const patch: Record<string, string> = { plan_id: planId };
    if ("billing_term" in local) patch.billing_term = term;
    const { error: updateError } = await db
      .from("subscriptions")
      .update(patch)
      .eq("id", subscriptionId);
    if (updateError) {
      return `Stripe now bills ${label}, but the local row didn't update (${updateError.message}). The Stripe webhook should catch up.`;
    }
    return `Changed to ${label}.`;
  });
}
