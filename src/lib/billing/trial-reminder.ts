// ============================================================
// The free trial's reminder (founder, 2026-12-21): the payment page says "we email you a reminder"
// the day before the first payment, so this sends it. Run every hour (/api/cron/trial-reminders):
// each Pro plan still in its free days whose first payment is within the next day gets one email,
// once (claimed in webhook_events, as the founder's alerts are). A plan already set to end is
// skipped: nothing will be charged. A tutor's two free weeks end with the same email, a week ahead: card
// networks ask for seven days' notice when a trial is longer than seven. It goes to whoever pays: a parent who paid from the student's link
// (checkout/parent-pay.ts) gets it, not the student. Never throws for one student's sake. Server only.
// ============================================================

import { trialEnding as forParent } from "@/lib/mail/parent";
import { sendMail } from "@/lib/mail/send";
import { trialEnding as forStudent } from "@/lib/mail/student";
import { appUrl } from "@/lib/reserve/notify";
import { PRO_PLAN, PRO_TERMS, TUTOR_AFFILIATE_PLAN, formatPrice } from "@/lib/marketing/offer";
import { settingsHref } from "@/lib/portal/settings-rules";
import { createAdminClient } from "@/lib/supabase/server";
import { claimOnce, releaseClaim } from "./alerts";
import { nextPayment } from "./next-payment";

const HOUR = 60 * 60 * 1000;
/** How long before the first payment the reminder goes out. */
export const REMIND_BEFORE_HOURS = 24;
/** Two hours over the week: this runs hourly, and one that failed is sent the next hour. */
export const REMIND_TUTOR_BEFORE_HOURS = 7 * 24 + 2;
/** The day is said in Central time, as the site's other dates are. */
const ZONE = "America/Chicago";

export interface TrialRow {
  plan_id?: string | null;
  user_id: string;
  stripe_subscription_id: string;
  stripe_customer_id?: string | null;
  billing_term: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean | null;
  /** An end set for a day: the day a Cohort seat opens (checkout/pro-until-cohort.ts). */
  cancel_at?: string | null;
}

export interface TrialFacts {
  first: string | null;
  plan: string;
  /** "December 24". */
  day: string;
  /** The plan's own price; the run puts in what Stripe will take, less any code (next-payment.ts). */
  amount: string;
  price: number;
  /** What the payment covers: "month", "3 months". */
  covers: string;
  url: string;
}

/** The email's facts for one plan, or null when it is not due one: its free days end later than
 *  its notice from `now`, have already ended, or it is set to end with them. */
export function reminderFor(row: TrialRow, now: Date, firstName: string | null): TrialFacts | null {
  if (!row.current_period_end || row.cancel_at_period_end) return null;
  const ends = new Date(row.current_period_end).getTime();
  // it ends with its free days, so nothing is charged
  if (row.cancel_at && new Date(row.cancel_at).getTime() <= ends) return null;
  const tutor = row.plan_id === TUTOR_AFFILIATE_PLAN.id;
  const notice = (tutor ? REMIND_TUTOR_BEFORE_HOURS : REMIND_BEFORE_HOURS) * HOUR;
  if (!(ends > now.getTime() && ends <= now.getTime() + notice)) return null;
  const term = PRO_TERMS.find((t) => t.term === row.billing_term);
  const price = tutor ? TUTOR_AFFILIATE_PLAN.monthly : term?.price;
  if (!price) return null;
  const months = tutor ? 1 : (term?.months ?? 1);
  return {
    first: firstName,
    plan: tutor ? "your tutor plan" : PRO_PLAN.name,
    day: new Date(ends).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      timeZone: ZONE,
    }),
    amount: formatPrice(price),
    price,
    covers: months === 1 ? "month" : `${months} months`,
    url: `${appUrl()}${tutor ? "/tutor?page=code" : settingsHref("plan")}`,
  };
}

/** Sends every reminder that is due at `now`. Returns how many went out. */
export async function sendTrialReminders(now: Date = new Date()): Promise<number> {
  const db = createAdminClient();
  const { data: rows, error } = await db
    .from("subscriptions")
    .select(
      "user_id, plan_id, stripe_subscription_id, stripe_customer_id, billing_term, current_period_end, cancel_at_period_end, cancel_at"
    )
    .eq("status", "trialing")
    .in("plan_id", [PRO_PLAN.id, TUTOR_AFFILIATE_PLAN.id])
    .gt("current_period_end", now.toISOString())
    .lte(
      "current_period_end",
      new Date(now.getTime() + REMIND_TUTOR_BEFORE_HOURS * HOUR).toISOString()
    );
  if (error) throw new Error(`trial reminders: ${error.message}`);
  if (!rows?.length) return 0;
  const { parentPayer } = await import("@/lib/checkout/parent-pay");
  let sent = 0;
  for (const row of rows) {
    try {
      const { data: user } = await db
        .from("users")
        .select("id, first_name, email")
        .eq("clerk_id", row.user_id)
        .maybeSingle();
      const due = reminderFor(row, now, user?.first_name ?? null);
      if (!due || !user) continue;
      // read before the email is claimed: if Stripe does not answer, the next hour tries again
      const payer = await parentPayer(
        { id: user.id, clerkId: row.user_id, email: user.email },
        { customerId: row.stripe_customer_id, subscriptionId: row.stripe_subscription_id },
        appUrl()
      );
      const to = payer?.email ?? user.email;
      if (!to) continue;
      due.amount = await nextPayment(row.stripe_subscription_id, due.price);
      const mail = payer
        ? forParent({ ...due, student: user.first_name || "Your student", url: payer.manageUrl })
        : forStudent(due);
      const key = `trial-reminder:${row.stripe_subscription_id}`;
      if (!(await claimOnce(key, "trial-reminder", undefined, "trial-reminder"))) continue;
      // the family is about to be charged: a send that fails gives its claim back, and the next hour
      // tries again. The key keeps a send that did go out from going twice
      const ok = await sendMail(to, mail, { once: key }).catch((e) => {
        console.error("[billing] a trial reminder was refused", e);
        return false;
      });
      if (ok) sent += 1;
      else await releaseClaim(key, "trial-reminder");
    } catch (e) {
      console.error("[billing] a trial reminder was not sent", e);
    }
  }
  return sent;
}
