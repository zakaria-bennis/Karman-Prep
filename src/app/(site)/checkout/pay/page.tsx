import { PRO_CARD_LINE } from "@/lib/pro-guarantee/words";
import { redirect } from "next/navigation";
import { CHECKOUT_NOTICES, afterRefusal, withNotice } from "@/lib/checkout/notices";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import Paid from "@/components/site/reserve/Paid";
import { planBullets, privatePack } from "@/components/site/deal/pricing-data";
import { CANCEL_PRIVATE, HOW_TO_CANCEL } from "@/lib/plans/cancel-words";
import PayStage from "@/components/site/reserve/PayStage";
import ReaderDays from "@/components/site/reserve/ReaderDays";
import PayTrouble from "@/components/site/reserve/PayTrouble";
import { ROUTES } from "@/components/site/routes";
import { safeAuth } from "@/lib/auth/dev-auth";
import {
  forStudent,
  hoursWords,
  packageNext,
  packagePaid,
  packageTerms,
} from "@/lib/checkout/package-words";
import { isPackage, planPayment, type PackageFor, type PlanPayment } from "@/lib/checkout/plan-pay";
import { money } from "@/lib/billing/alert-text";
import { priceLabel } from "@/lib/integrations/stripe/prices";
import { cancelPath } from "@/lib/integrations/stripe/start-checkout";
import {
  PLAN_RENEWAL,
  PRIVATE_PACKAGES,
  PRO_PLAN,
  formatPrice,
  type ProTerm,
} from "@/lib/marketing/offer";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { SITE } from "@/lib/marketing/site-copy";
import { createAdminClient } from "@/lib/supabase/server";
import {
  ONE_TRIAL,
  TRIAL_WORDS,
  renewLine,
  paidWords,
  startedLine,
  trialStepMarks,
} from "@/app/dashboard/student/_portal/trial/words";
import { isBillingTerm } from "@/lib/integrations/stripe/prices";
import { planPaid, planPayable } from "./actions";

export const metadata = {
  title: { absolute: "Karman Prep: Payment" },
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const W = RESERVE.payPage.paid;

/** What the page says about the plan or package being bought: its name, what it includes and the
 *  line under that, and its welcome once paid. */
function about(planId: string, term: string | null, usual: string, hours?: PackageFor) {
  const pkg = PRIVATE_PACKAGES.find((p) => p.id === planId);
  if (pkg) {
    return {
      name: forStudent(pkg.name, hours?.student ?? null),
      what: forStudent(hoursWords(pkg.hours), hours?.student ?? null),
      note: packagePaid(pkg.hours, hours?.student ?? null),
      includes: planBullets(pkg.id),
      promise: `${privatePack(pkg.id).guarantee}.`,
      line: packageNext(hours?.student ?? null, hours?.tutored ?? false),
    };
  }
  return {
    name: PRO_PLAN.name,
    what: PRO_PLAN.name,
    note: isBillingTerm(term ?? undefined)
      ? `You paid {amount}. ${renewLine(term as ProTerm).replace("{amount}", usual)}`
      : null,
    includes: planBullets(PRO_PLAN.id),
    // the 12-month plan is one payment that does not renew, so there is nothing to cancel
    promise: term === "year" ? PRO_CARD_LINE : `${PRO_CARD_LINE} ${PLAN_RENEWAL}`,
    line: W.planLine,
  };
}

/** What a page already paid says was paid: nothing of a bank payment on its way; in the free
 *  days, the first payment and its day. */
function noteOf(pay: PlanPayment, note: string | null): string | null {
  if (pay.state !== "paid") return null;
  if (pay.trial === "charged")
    return ONE_TRIAL.charged.replace("{amount}", money(pay.paid ?? pay.spec.amount * 100));
  if (pay.first && isBillingTerm(pay.spec.term))
    return paidWords(pay.spec.term, pay.first, pay.first.seat);
  if (!note || !pay.paid) return null;
  return note.replace("{amount}", money(pay.paid));
}

/** Our own payment page for Pro, on any of its terms (founder, 2026-11-26), and for a private
 *  package bought without a call (founder, 2026-11-28): the same screen a cohort seat is paid on
 *  (PayStage), instead of Stripe's page. /checkout/start opens the checkout and sends the buyer here
 *  with its id (?s=). Once paid, the same address says so and opens the portal. */
export default async function PlanPayPage({
  searchParams,
}: {
  searchParams: Promise<{ s?: string; retry?: string }>;
}) {
  const { s = "", retry } = await searchParams;
  const { userId } = await safeAuth();
  if (!userId) redirect(`/auth/sign-in?redirect_url=${encodeURIComponent(`/checkout/pay?s=${s}`)}`);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const [pay, { data: me }] = await Promise.all([
    planPayment(userId, s, appUrl),
    createAdminClient().from("users").select("role").eq("clerk_id", userId).maybeSingle(),
  ]);
  if (!pay) redirect(ROUTES.pricing);
  if (pay.state === "trouble") return <PayTrouble again={`/checkout/pay?s=${s}`} />;
  // a package this student may not have: back where the buyer came from, told why when a true line
  // exists (on the SAT day itself none does: the offer is simply gone there)
  if (pay.state === "closed") redirect(pay.said ? withNotice(pay.back, pay.said) : pay.back);
  const { spec } = pay;
  // the checkout ran out unpaid, or its bank payment failed: a new one, for the same plan
  if (pay.state === "gone" || pay.state === "failed")
    redirect(
      `${ROUTES.checkout}?plan=${spec.planId}${isPackage(spec.planId) ? "" : `&term=${spec.term}`}${
        pay.state === "failed" ? "&retry=bank" : ""
      }`
    );
  const amount = formatPrice(spec.amount);
  const plan = about(spec.planId, spec.term, amount, "hours" in pay ? pay.hours : undefined);
  // a first Pro plan: free days, so nothing is due today. The day is the buyer's own once the page
  // is open in their browser; Central until then.
  const term = isBillingTerm(spec.term) ? spec.term : null;
  const trialOn = pay.state === "open" && pay.trialDays > 0 && term !== null;
  // a Cohort seat waits to open: Pro ends that day, too soon for its guarantee
  const seat = pay.state === "open" && pay.beforeSeat === true;
  const now = new Date();
  const paid = {
    name: "",
    welcome: {
      plan: plan.name,
      cheer: W.planCheer,
      line: plan.line,
      clearing: W.planClearingText,
    },
    what: plan.what,
    amount,
    note: trialOn && term ? startedLine(term, now, seat) : plan.note,
    // a parent's account opens the parent portal, where the student is
    next:
      "hours" in pay && pay.hours?.back
        ? pay.hours.back.replace("page=account", "page=schedule")
        : me?.role === "parent"
          ? "/dashboard/parent"
          : "/dashboard/student?welcome=1",
  };
  return (
    <SitePage kind="lit" bare noTheme className={litFonts}>
      <section className="pg-hero gq rs-page" id="top">
        <div className="mist" aria-hidden="true" />
        {pay.state === "open" ? (
          <PayStage
            flow="plan"
            settle={planPaid}
            payable={planPayable.bind(
              null,
              { list: s, tap: pay.tapId },
              pay.purchases ?? 0,
              pay.ends
            )}
            clientSecret={pay.clientSecret}
            tapSecret={pay.tapSecret}
            publishableKey={process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ""}
            back={pay.hours?.back ?? cancelPath(spec.planId, me?.role ?? null)}
            title={trialOn ? TRIAL_WORDS.payTitle : plan.name}
            what={plan.what}
            amount={amount}
            price={amount}
            // "$99 a month" without its "$99"; a package is paid once, so nothing
            per={priceLabel(spec).slice(amount.length).trim() || undefined}
            legal={{
              terms: { href: ROUTES.terms, label: SITE["terms link"] },
              privacy: { href: ROUTES.privacy, label: SITE["privacy link"] },
            }}
            later={null}
            renews={{
              price: spec.amount,
              line: term
                ? renewLine(term, { free: trialOn, seat })
                : packageTerms(pay.hours?.student ?? null),
            }}
            // beside the trial's steps the list keeps to its first three lines
            includes={trialOn ? plan.includes.slice(0, 3) : plan.includes}
            promise={seat ? (term === "year" ? "" : PLAN_RENEWAL) : plan.promise}
            email={pay.email}
            phone={pay.phone}
            promo
            notice={retry === "bank" ? RESERVE.payPage.bankFailed : undefined}
            info={[pay.added, pay.ends].filter(Boolean).join(" ") || null}
            cancel={isPackage(spec.planId) ? `${CANCEL_PRIVATE} ${HOW_TO_CANCEL}` : null}
            trial={
              trialOn && term
                ? {
                    steps: trialStepMarks(term, now, "{first}", seat),
                    go: TRIAL_WORDS.go,
                    going: TRIAL_WORDS.starting,
                    today: TRIAL_WORDS.today,
                    under: ONE_TRIAL.under,
                    charged: ONE_TRIAL.charged,
                  }
                : null
            }
            paid={paid}
          />
        ) : (
          <Paid
            {...paid}
            state={pay.state === "clearing" ? "clearing" : "paid"}
            note={<ReaderDays text={noteOf(pay, plan.note)} />}
            next={pay.state === "refused" ? afterRefusal(pay.said, paid.next) : paid.next}
            ended={"ended" in pay ? pay.ended : null}
            instead={pay.state === "refused" ? CHECKOUT_NOTICES[pay.said] : null}
            late={"late" in pay && pay.late === true}
          />
        )}
      </section>
    </SitePage>
  );
}
