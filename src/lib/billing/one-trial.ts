// One free trial per card (founder, 2026-12-28), counted apart for Pro and for the tutor plan: a card that
// tried Pro for a child may still start a tutor. When a plan begins its free days, a coded form of the
// card behind it is kept in trial_cards. A card that already had a trial pays from the first day: the free
// days are ended at Stripe, which takes the first payment at once. The payment page says so before the button
// (oneTrialRule in offer.ts). Called by the payment page and by Stripe's own message, in either order, and
// safe to repeat.
//
// Kept: a keyed hash (CRON_SECRET) of the id Stripe gives for the card, never the number. Problems are logged.
// Server only.
import { createHmac } from "node:crypto";
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { TRIAL_RULE } from "@/lib/integrations/stripe/schemas";
import { PRO_PLAN, TUTOR_AFFILIATE_PLAN } from "@/lib/marketing/offer";
import type { UntypedAdmin } from "@/lib/school/db";
import { createAdminClient } from "@/lib/supabase/server";
import { alertOnce } from "./alerts";
import { endSecondTrial } from "./two-pro";

/** Set in the same request that ends the free days, so the paid page can say why something was charged. */
const ENDED = { trial_ended: "card-had-one" } as const;

/** Stripe's own id for the card or payment account behind a way to pay. */
export function steadyId(pm: Stripe.PaymentMethod): string | null {
  const id =
    pm.type === "card"
      ? pm.card?.fingerprint
      : pm.type === "us_bank_account"
        ? pm.us_bank_account?.fingerprint
        : pm.type === "cashapp"
          ? pm.cashapp?.buyer_id
          : pm.type === "link"
            ? pm.link?.email?.trim().toLowerCase()
            : null;
  return id ? `${pm.type}:${id}` : null;
}

/** What is kept of it: 64 characters that cannot be turned back. The tutor plan's are its own. */
export const cardHash = (id: string, secret: string, tutor = false): string =>
  createHmac("sha256", secret)
    .update(`trial-card:${tutor ? "tutor:" : ""}${id}`)
    .digest("hex");

/** Whether another plan's trial already used this plan's card. The first plan to ask claims the card. */
async function cardHadTrial(sub: Stripe.Subscription, tutor: boolean): Promise<boolean> {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    // a setting only the founder can put back: told once a day (the admin's Today lists it too)
    await alertOnce(`trial-setting:${new Date().toISOString().slice(0, 10)}`, "setup", {
      subject: "A site setting is missing: CRON_SECRET",
      lines: [
        "Free trials are not being checked, and the daily emails and reminders don't run.",
        "Set CRON_SECRET on the live site. The admin portal's Settings page shows when it is there.",
      ],
    });
    throw new Error("CRON_SECRET is not set");
  }
  // trial_cards is not in the generated types
  const db = createAdminClient() as unknown as UntypedAdmin;
  // a plan is checked once
  const mine = await db
    .from("trial_cards")
    .select("card_hash")
    .eq("stripe_subscription_id", sub.id)
    .limit(1)
    .maybeSingle();
  if (mine.error) throw new Error(mine.error.message);
  if (mine.data) return false;
  const held = sub.default_payment_method;
  if (!held) throw new Error("no way to pay on it yet"); // Stripe's next message asks again
  const pm = typeof held === "string" ? await stripe.paymentMethods.retrieve(held) : held;
  const id = steadyId(pm);
  if (!id) throw new Error(`no id on the ${pm.type}`);
  const card_hash = cardHash(id, secret, tutor);
  const { error } = await db
    .from("trial_cards")
    .insert({ card_hash, stripe_subscription_id: sub.id });
  if (!error) return false;
  if (error.code !== "23505") throw new Error(error.message);
  const owner = await db
    .from("trial_cards")
    .select("stripe_subscription_id")
    .eq("card_hash", card_hash)
    .maybeSingle();
  if (owner.error) throw new Error(owner.error.message);
  return !!owner.data && owner.data.stripe_subscription_id !== sub.id;
}

/** Ends the free days now. Stripe takes the first payment at once; if it fails the plan is past due, which is
 *  neither Pro (plans/resolve.ts) nor a tutor plan (tutor-affiliate/rules.ts). The key makes every repeat the same request. */
const endTrial = (id: string) =>
  stripe.subscriptions.update(
    id,
    {
      trial_end: "now",
      proration_behavior: "none",
      payment_behavior: "allow_incomplete",
      off_session: true,
      metadata: ENDED,
      expand: ["latest_invoice"],
    },
    { idempotencyKey: `one-trial:${id}` }
  );

/** The subscription as it stands once its card has been checked. Never throws. */
export async function oneTrialPerCard(sub: Stripe.Subscription): Promise<Stripe.Subscription> {
  const planId = sub.items?.data?.[0]?.price?.metadata?.plan_id ?? sub.metadata?.planId;
  const tutor = planId === TUTOR_AFFILIATE_PLAN.id;
  if (sub.status !== "trialing" || !(tutor || planId === PRO_PLAN.id)) return sub;
  try {
    if (!(await cardHadTrial(sub, tutor))) return sub;
    // only a plan whose buyer was told the rule before paying, and that is still running on
    if (sub.metadata?.trial_rule !== TRIAL_RULE.trial_rule) return sub;
    if (sub.cancel_at_period_end || sub.cancel_at) return sub;
    // a second Pro for the same student ends, and takes nothing. Asked here too, the last step before a payment:
    // not every caller asks first, and $199 was taken for a plan that was then stopped (2027-01-01)
    if (!tutor && (await endSecondTrial(sub.metadata?.userId ?? "", sub)))
      return await stripe.subscriptions.retrieve(sub.id, { expand: ["latest_invoice"] });
  } catch (e) {
    console.error(`[one-trial] ${sub.id} was not checked`, e instanceof Error ? e.message : e);
    return sub;
  }
  try {
    return await endTrial(sub.id);
  } catch (e) {
    console.error(`[one-trial] ${sub.id} not ended`, e instanceof Error ? e.message : e);
    // the other caller may have ended it: its plan is never written over with an older one
    return stripe.subscriptions.retrieve(sub.id, { expand: ["latest_invoice"] }).catch(() => sub);
  }
}

/** What the free days came to, for the paid page: still running, ended with the first payment made, on its
 *  way from a bank, or refused. Null for a plan with nothing to say about a trial. */
export function trialOutcome(
  sub: Stripe.Subscription
): "running" | "paid" | "clearing" | "unpaid" | null {
  if (sub.status === "trialing") return "running";
  if (sub.metadata?.trial_ended !== ENDED.trial_ended) return null;
  if (sub.status === "past_due" || sub.status === "unpaid") return "unpaid";
  if (sub.status !== "active") return null;
  const invoice = sub.latest_invoice;
  return invoice && typeof invoice !== "string" && invoice.status === "open" ? "clearing" : "paid";
}
