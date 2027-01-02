// /billing: choosing or managing a paid plan, for an account that is not a student's (a student's
// plan lives in the portal's Settings). It is the Pricing page's own cards (PricingPage.tsx), in the
// same world, so the prices here can never differ from the ones a visitor was shown (founder,
// 2026-11-25). A plan carried in the address (?plan=pro&term=month, from checkout when it could not
// start) opens on its side with its term picked; when checkout failed (?said=checkout-failed) the page
// says its own "Billing could not open" line above it, and a student, sent on to Settings, Plan, is told
// there. An account that already has a plan sees it named
// above the cards, with the way into Stripe's portal (PlanNow.tsx).
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import PlanNow from "@/components/site/deal/PlanNow";
import PricingPage from "@/components/site/deal/PricingPage";
import CheckoutFailed from "@/components/site/deal/CheckoutFailed";
import { pricingData } from "@/components/site/deal/pricing-data";
import { fraunces } from "@/components/site/display-font";
import { litFonts } from "@/components/site/home/fonts";
import { noticeOf } from "@/lib/checkout/notices";
import { safeAuth } from "@/lib/auth/dev-auth";
import { findStripePrice, isBillingTerm, priceLabel } from "@/lib/integrations/stripe/prices";
import {
  CONTACT,
  PRO_DEFAULT_TERM,
  PRO_PLAN,
  PRO_TERMS,
  TUTOR_AFFILIATE_PLAN,
} from "@/lib/marketing/offer";
import { section } from "@/lib/marketing/site-copy";
import { settingsHref } from "@/lib/portal/settings-rules";
import { TUTOR_WELCOME_PATH } from "@/lib/tutor-affiliate/buyer";
import { createAdminClient } from "@/lib/supabase/server";
import { LIVE_SUBSCRIPTION_STATUSES, pickSubscription } from "@/lib/billing/subscription-pick";
import { resolveEffectiveClerkId, resolveEffectiveRole } from "@/lib/supabase/queries/admin";
import { liveWords } from "@/lib/live-words/load";

export const metadata: Metadata = {
  title: { absolute: "Your plan | Karman" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

const NAMES: Record<string, string> = {
  [PRO_PLAN.id]: PRO_PLAN.name,
  [TUTOR_AFFILIATE_PLAN.id]: TUTOR_AFFILIATE_PLAN.name,
};
/** Where a term sits on Pro's card, which lists them in PRO_TERMS' order (pricing-data.ts). */
const termAt = (term: string) => PRO_TERMS.findIndex((t) => t.term === term);

/** Whether a parent has a connected student. A read that fails says no: the plans are shown, as before. */
async function hasStudent(clerkId: string): Promise<boolean> {
  const { data } = await createAdminClient()
    .from("parent_student_links")
    .select("id, parent:users!parent_student_links_parent_user_id_fkey!inner (clerk_id)")
    .eq("parent.clerk_id", clerkId)
    .limit(1);
  return !!data?.length;
}

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  // words put live from the Page Studio (src/lib/live-words): read before anything is drawn
  await liveWords();
  const plan = typeof params.plan === "string" && params.plan in NAMES ? params.plan : null;
  const term = isBillingTerm(params.term) ? params.term : PRO_DEFAULT_TERM;

  const { userId } = await safeAuth();
  if (!userId) {
    const back = plan ? `/billing?plan=${plan}&term=${term}` : "/billing";
    redirect(`/auth/sign-in?redirect_url=${encodeURIComponent(back)}`);
  }

  // the tutor plan is on no card here: its own page says what happened and offers the payment page again
  if (plan === TUTOR_AFFILIATE_PLAN.id && params.said === "checkout-failed")
    redirect(`${TUTOR_WELCOME_PATH}?said=checkout-failed`);

  // A student's plan and billing live in the portal's Settings (Plan and billing).
  const { clerkId } = await resolveEffectiveClerkId(userId);
  // The plan picked and a failed checkout go along (SettingsPlan.tsx reads both).
  const failed = params.said === "checkout-failed";
  const role = await resolveEffectiveRole(clerkId);
  // what a parent pays for is on their child's plan, in the parent portal; a plan picked, or a word to say, stays
  if (role === "parent" && !plan && !params.said && (await hasStudent(clerkId)))
    redirect("/dashboard/parent?page=account");
  if (role === "student")
    redirect(
      settingsHref("plan", {
        plan,
        term: plan ? term : null,
        said: failed ? "checkout-failed" : null,
      })
    );

  const { data: sub } = await createAdminClient()
    .from("subscriptions")
    .select("plan_id, billing_term, status, current_period_end")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20)
    .then(({ data }) => ({ data: pickSubscription(data) }));
  const live = sub && LIVE_SUBSCRIPTION_STATUSES.has(sub.status) ? sub : null;
  const price =
    live && isBillingTerm(live.billing_term)
      ? findStripePrice(live.plan_id, live.billing_term)
      : null;

  const said = params.said === "staff-plan" ? noticeOf(params.said) : null;
  const s = section(58);
  const selfStudy = plan === PRO_PLAN.id;
  return (
    <SitePage kind="lit" noTheme className={`${litFonts} ${fraunces.variable}`}>
      <PricingPage
        {...pricingData(new Date())}
        start={selfStudy || live ? { side: "self", plan, term: termAt(term) } : undefined}
        top={
          live && NAMES[live.plan_id] ? (
            <PlanNow
              line={s["plan now"]
                .replace("{plan}", NAMES[live.plan_id])
                .replace("{price}", price ? priceLabel(price) : "")
                .replace(/, \.$/, ".")}
              due={live.status === "past_due" ? s["plan due"] : ""}
              renews={
                // a 12-month plan is one payment that does not renew, so no renewal day is named
                live.current_period_end && live.billing_term !== "year"
                  ? `${s["plan renews"]} ${new Date(live.current_period_end).toLocaleDateString(
                      "en-US",
                      // the server runs in UTC: name the Central day, the site's one clock
                      {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                        timeZone: "America/Chicago",
                      }
                    )}.`
                  : ""
              }
              manage={s["plan manage"]}
              trouble={s["plan trouble"].replace("{email}", CONTACT.billing)}
            />
          ) : failed ? (
            // checkout broke on the way to payment (checkout/start): the page's own line, the plan
            // still picked below, never the error itself; gone from the address once shown
            <CheckoutFailed line={s["plan trouble"].replace("{email}", CONTACT.billing)} />
          ) : said ? (
            <CheckoutFailed line={said} />
          ) : params.required === "1" ? (
            <p className="pz-now pz-need">{s["plan required"]}</p>
          ) : null
        }
      />
    </SitePage>
  );
}
