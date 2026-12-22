// ============================================================
// The free trial's reminder (founder, 2026-12-21): the payment page says "we email you a reminder"
// the day before the first payment, so this sends it. Run every hour (/api/cron/trial-reminders):
// each Pro plan still in its free days whose first payment is within the next day gets one email,
// once (claimed in webhook_events, as the founder's alerts are). A plan already set to end is
// skipped: nothing will be charged. It goes to whoever pays: a parent who paid from the student's link
// (checkout/parent-pay.ts) gets it, not the student. Never throws for one student's sake. Server only.
// ============================================================

import { appUrl, captured } from "@/lib/reserve/notify";
import { PRO_PLAN, PRO_TERMS, PRO_TRIAL, formatPrice } from "@/lib/marketing/offer";
import { settingsHref } from "@/lib/portal/settings-rules";
import { createAdminClient } from "@/lib/supabase/server";
import {
  TRIAL_ENDING_FOOT,
  trialEndingButton,
  trialEndingLines,
  trialEndingSubject,
  type TrialEndingProps,
} from "@/emails/TrialEnding";
import { claimOnce } from "./alerts";

const HOUR = 60 * 60 * 1000;
/** How long before the first payment the reminder goes out. */
export const REMIND_BEFORE_HOURS = 24;
/** The day is said in Central time, as the site's other dates are. */
const ZONE = "America/Chicago";

export interface TrialRow {
  user_id: string;
  stripe_subscription_id: string;
  stripe_customer_id?: string | null;
  billing_term: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean | null;
}

/** The email's facts for one plan, or null when it is not due one: its free days end later than a
 *  day from `now`, have already ended, or it is set to end with them. */
export function reminderFor(
  row: TrialRow,
  now: Date,
  firstName: string | null
): TrialEndingProps | null {
  if (!row.current_period_end || row.cancel_at_period_end) return null;
  const ends = new Date(row.current_period_end).getTime();
  if (!(ends > now.getTime() && ends <= now.getTime() + REMIND_BEFORE_HOURS * HOUR)) return null;
  const term = PRO_TERMS.find((t) => t.term === row.billing_term);
  if (!term) return null;
  return {
    firstName,
    plan: PRO_PLAN.name,
    days: PRO_TRIAL.days,
    day: new Date(ends).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      timeZone: ZONE,
    }),
    amount: formatPrice(term.price),
    planUrl: `${appUrl()}${settingsHref("plan")}`,
  };
}

/** Sends every reminder that is due at `now`. Returns how many went out. */
export async function sendTrialReminders(now: Date = new Date()): Promise<number> {
  const db = createAdminClient();
  const { data: rows, error } = await db
    .from("subscriptions")
    .select(
      "user_id, stripe_subscription_id, stripe_customer_id, billing_term, current_period_end, cancel_at_period_end"
    )
    .eq("status", "trialing")
    .eq("plan_id", PRO_PLAN.id)
    .gt("current_period_end", now.toISOString())
    .lte("current_period_end", new Date(now.getTime() + REMIND_BEFORE_HOURS * HOUR).toISOString());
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
      const props: TrialEndingProps = payer
        ? {
            ...due,
            firstName: null,
            forName: user.first_name || "Your student",
            planUrl: payer.manageUrl,
          }
        : due;
      const key = `trial-reminder:${row.stripe_subscription_id}`;
      if (!(await claimOnce(key, "trial-reminder", undefined, "trial-reminder"))) continue;
      const subject = trialEndingSubject(props);
      const lines = [
        ...trialEndingLines(props),
        `${trialEndingButton(props)}: ${props.planUrl}`,
        TRIAL_ENDING_FOOT,
      ];
      if (!(await captured(subject, lines, to).catch(() => false))) {
        if (!process.env.RESEND_API_KEY) continue;
        const { sendTrialEndingEmail } =
          await import("@/lib/integrations/resend/trial-ending-email");
        await sendTrialEndingEmail(to, props);
      }
      sent += 1;
    } catch (e) {
      console.error("[billing] a trial reminder was not sent", e);
    }
  }
  return sent;
}
