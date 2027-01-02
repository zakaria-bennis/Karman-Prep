// The notice a week before a 3-month Pro renews, or a 12-month one ends (founder, 2026-12-30: only those two; a
// monthly plan gets none). Read by the hourly job (/api/cron/trial-reminders). To whoever pays, once for each
// payment, behind its switch. Never throws. Server only.
import { parentPayer } from "@/lib/checkout/parent-pay";
import { stripe } from "@/lib/integrations/stripe/client";
import { PRO_PLAN, PRO_TERMS, formatPrice } from "@/lib/marketing/offer";
import { renewsSoon, yearEndsSoon } from "@/lib/mail/plan-news";
import { mailsOn, post } from "@/lib/mail/post";
import { settingsHref } from "@/lib/portal/settings-rules";
import { nextTermOf } from "@/lib/portal/next-term";
import { appUrl } from "@/lib/reserve/notify";
import { createAdminClient } from "@/lib/supabase/server";
import { nextPayment } from "./next-payment";

export const NOTICE_DAYS = 7;

export async function sendRenewalNotices(now: Date = new Date()): Promise<number> {
  try {
    const on = await mailsOn();
    if (!on.has("student/renewal-coming") && !on.has("parent/renewal-coming")) return 0;
    const db = createAdminClient();
    const { data, error } = await db
      .from("subscriptions")
      .select(
        "user_id, stripe_subscription_id, stripe_customer_id, billing_term, current_period_end, cancel_at_period_end, cancel_at"
      )
      .eq("status", "active")
      .eq("plan_id", PRO_PLAN.id)
      .in("billing_term", ["quarter", "year"])
      .gt("current_period_end", now.toISOString())
      .lte("current_period_end", new Date(now.getTime() + NOTICE_DAYS * 864e5).toISOString());
    if (error) throw new Error(error.message);
    let sent = 0;
    for (const row of data ?? []) {
      try {
        const year = row.billing_term === "year";
        // a 3-month plan set to end takes no payment
        if (!row.current_period_end || (!year && (row.cancel_at_period_end || row.cancel_at)))
          continue;
        const { data: who } = await db
          .from("users")
          .select("id, first_name, email")
          .eq("clerk_id", row.user_id)
          .maybeSingle();
        if (!who) continue;
        const payer = await parentPayer(
          { id: who.id, clerkId: row.user_id, email: who.email },
          { customerId: row.stripe_customer_id, subscriptionId: row.stripe_subscription_id },
          appUrl()
        );
        const id = payer ? "parent/renewal-coming" : "student/renewal-coming";
        if (!on.has(id)) continue;
        const next = year
          ? null
          : nextTermOf(await stripe.subscriptions.retrieve(row.stripe_subscription_id), "quarter");
        const term = PRO_TERMS.find((t) => t.term === (next ?? "quarter"))!;
        const facts = {
          student: payer ? who.first_name || "Your student" : null,
          plan: PRO_PLAN.name,
          day: new Date(row.current_period_end).toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            timeZone: "America/Chicago",
          }),
          url: payer?.manageUrl ?? `${appUrl()}${settingsHref("plan")}`,
        };
        const went = await post({
          id,
          about: `sub:${row.stripe_subscription_id}:${row.current_period_end.slice(0, 10)}`,
          userId: payer ? null : who.id,
          to: payer?.email ?? who.email,
          mail: year
            ? yearEndsSoon(facts)
            : renewsSoon({
                ...facts,
                // a new length starts at its own price; the same one may have a code on it
                amount: next
                  ? formatPrice(term.price)
                  : await nextPayment(row.stripe_subscription_id, term.price),
                covers: term.months === 1 ? "month" : `${term.months} months`,
              }),
        });
        if (went) sent += 1;
      } catch (e) {
        console.error("[billing] a renewal notice was not sent", e);
      }
    }
    return sent;
  } catch (e) {
    console.error("[billing] the renewal notices were not read", e);
    return 0;
  }
}
