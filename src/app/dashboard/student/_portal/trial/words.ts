// The free-trial offer's words and numbers (TrialOffer.tsx, TrialBar.tsx), worked out from offer.ts so
// no price or day is written twice. The selling words never mention a card either way (founder,
// 2026-12-20); the line under the terms states the amount and the day it is charged.
import {
  ONE_TRIAL_RULE,
  PLAN_RENEWAL,
  PRO_DEFAULT_TERM,
  PRO_PLAN,
  PRO_TERMS,
  PRO_TRIAL,
  formatPrice,
  type ProTerm,
} from "@/lib/marketing/offer";

export { PRO_DEFAULT_TERM, type ProTerm };

const DAY = 24 * 60 * 60 * 1000;

/** The day the trial ends and the first payment is taken: "December 23", in the reader's own zone. */
export function chargeDay(now: Date, timeZone?: string): string {
  return new Date(now.getTime() + PRO_TRIAL.days * DAY).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone,
  });
}

/** What is charged once the free days are up, on which day, and how it ends. */
export function thenLine(term: ProTerm, now: Date, timeZone?: string): string {
  const t = PRO_TERMS.find((x) => x.term === term) ?? PRO_TERMS[0];
  const price = formatPrice(t.price);
  const day = chargeDay(now, timeZone);
  if (!t.renews) return `Then ${price} once on ${day}, for 12 months. It doesn't renew.`;
  const every = t.months === 1 ? "a month" : `every ${t.months} months`;
  return `Then ${price} ${every}, starting ${day}. ${PLAN_RENEWAL}`;
}

/** Under the terms: nothing today, then what is charged, on which day, and how it ends. */
export const chargeLine = (term: ProTerm, now: Date, timeZone?: string): string =>
  `$0 today. ${thenLine(term, now, timeZone)}`;

/** Under the terms for a student who has had a plan before: no free days, so what is paid today. */
export function payLine(term: ProTerm): string {
  const t = PRO_TERMS.find((x) => x.term === term) ?? PRO_TERMS[0];
  const price = formatPrice(t.price);
  if (!t.renews) return `${price} today, for 12 months. It doesn't renew.`;
  return `${price} today, then ${price} ${t.months === 1 ? "a month" : `every ${t.months} months`}. ${PLAN_RENEWAL}`;
}

/** "month", "3 months": how often a renewing plan is paid. */
const everyOf = (months: number) => (months === 1 ? "month" : `${months} months`);

/** Read right at the pay button, before paying: that the plan renews, how often, for how much and how to stop
 *  (2027-01-01). {amount}: the price it renews for, less a code that
 *  lasts for good. `byLink`: a parent with no account here, who cancels from the link in
 *  the emails (checkout/parent-pay.ts). */
export function renewLine(term: ProTerm, byLink = false): string {
  const t = PRO_TERMS.find((x) => x.term === term) ?? PRO_TERMS[0];
  if (!t.renews) return `One payment for ${t.months} months. It doesn't renew.`;
  return `Renews every ${everyOf(t.months)} for {amount} until you cancel. Cancel any time ${
    byLink ? "from the link in our emails" : "in your account, under Plan"
  }.`;
}

/** On the screen after the payment page, once the free days have begun. {first}: the first payment, less any code. */
export function startedLine(term: ProTerm, now: Date, timeZone?: string): string {
  return `Nothing was charged today. Your first payment is {first} on ${chargeDay(now, timeZone)}.`;
}

/** One free trial per card or payment account (src/lib/billing/one-trial.ts), on the payment page. */
export const ONE_TRIAL = {
  /** Right under the payment page's button. {amount} is the first payment, less any promotion code. */
  under: "$0 today, or {amount} today if your card or payment account already had a free trial.",
  /** Once paid, in place of "nothing was charged today". */
  charged:
    "Your card or payment account already had a free trial, so your plan began with its first payment.",
} as const;

/** The payment page's three steps: today, the reminder the day before the first payment
 *  (src/lib/billing/trial-reminder.ts sends it), and the day that payment is taken, with what follows it.
 *  `first`: what stands for the first payment where a promotion code can lower it. */
export function trialSteps(term: ProTerm, now: Date, timeZone?: string, first?: string) {
  const t = PRO_TERMS.find((x) => x.term === term) ?? PRO_TERMS[0];
  return [
    { when: "Today", what: `All of ${PRO_PLAN.name} opens. You pay $0. ${ONE_TRIAL_RULE}` },
    {
      when: chargeDay(new Date(now.getTime() - DAY), timeZone),
      what: "We email you a reminder.",
    },
    {
      when: chargeDay(now, timeZone),
      what: `Your first payment, ${first ?? formatPrice(t.price)}${
        t.renews
          ? `. Then ${formatPrice(t.price)} every ${everyOf(t.months)} until you cancel`
          : ` for ${t.months} months`
      }. Cancel before this day and you pay nothing.`,
    },
  ];
}

export const TRIAL_WORDS = {
  title: `Your next ${PRO_TRIAL.days} days of SAT prep are on us`,
  go: "Start my free trial",
  /** The payment page (PayStage.tsx): "$0 today", and its button while it works. */
  today: "today",
  /** The payment page's heading when the plan starts with the free days. */
  payTitle: `${PRO_PLAN.name}, free for ${PRO_TRIAL.days} days`,
  starting: "Starting your trial",
  /** Under the offer's card: closes it. */
  later: "Not now",
  /** Beside the student's own button: a link their parent pays on (/join/pay). */
  parent: "Ask a parent to pay",
  /** The text that goes with the link. */
  parentText: `Can you start my free trial of Karman ${PRO_PLAN.name}?`,
  parentCopied: "Copied. Paste it in a text to your parent.",
  parentSent: "Sent",
  parentReady: "Send the link",
  /** Under the charge line: one link to the Pricing page, for the plans with a tutor. */
  more: "Want a tutor? See Cohort and Private",
  /** The bar across the portal for a student on the free plan. */
  bar: `Unlock all of Karman with a ${PRO_TRIAL.days}-day free trial.`,
  /** After the day a Cohort seat opens, on the same bar. */
  barWaiting: `Want ${PRO_PLAN.name} before then?`,
  barGo: "Start free trial",
} as const;

/** The same offer to a student who has had a plan before: Pro at its price, and no trial named. */
/** The bar, for a student whose Pro is off until its failed payment is paid. */
export const OVERDUE = {
  title: "Your payment",
  bar: `Your last payment didn't go through, so ${PRO_PLAN.name} is paused.`,
  go: "Open plan",
} as const;

export const PRO_WORDS = {
  title: `Everything in ${PRO_PLAN.name}`,
  bar: `Unlock all of Karman with ${PRO_PLAN.name}.`,
  barGo: `See ${PRO_PLAN.name}`,
  parentText: `Can you pay for Karman ${PRO_PLAN.name} for me?`,
} as const;
