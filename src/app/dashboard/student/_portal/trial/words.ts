// The free-trial offer's words and numbers (TrialOffer.tsx, TrialBar.tsx), worked out from offer.ts so
// no price or day is written twice. The selling words never mention a card either way (founder,
// 2026-12-20); the line under the terms states the amount and the day it is charged.
import { dayMark, sayDays } from "@/lib/dates/reader-day";
import {
  oneTrialRule,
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
  return sayDays(trialEndMark(now), timeZone);
}
const trialEndMark = (now: Date) => dayMark(now.getTime() + PRO_TRIAL.days * DAY);

/** What is charged once the free days are up, on which day, and how it ends. */
export function thenLine(term: ProTerm, now: Date, timeZone?: string, seat = false): string {
  const t = PRO_TERMS.find((x) => x.term === term) ?? PRO_TERMS[0];
  const price = formatPrice(t.price);
  const day = chargeDay(now, timeZone);
  if (!t.renews) return `Then ${price} once on ${day}, for 12 months. It doesn't renew.`;
  const every = t.months === 1 ? "a month" : `every ${t.months} months`;
  return `Then ${upTo(seat)}${price} ${every}, starting ${day}. ${PLAN_RENEWAL}`;
}

/** Under the terms: nothing today, then what is charged, on which day, and how it ends. */
export const chargeLine = (term: ProTerm, now: Date, timeZone?: string, seat = false): string =>
  `$0 today. ${thenLine(term, now, timeZone, seat)}`;

/** Under the terms for a student who has had a plan before: no free days, so what is paid today. */
export function payLine(term: ProTerm, seat = false): string {
  const t = PRO_TERMS.find((x) => x.term === term) ?? PRO_TERMS[0];
  const price = formatPrice(t.price);
  if (!t.renews) return `${price} today, for 12 months. It doesn't renew.`;
  return `${price} today, then ${upTo(seat)}${price} ${t.months === 1 ? "a month" : `every ${t.months} months`}. ${PLAN_RENEWAL}`;
}

/** What a renewing plan goes on until: a waiting Cohort seat ends it the day it opens (plans/opening-words.ts),
 *  often before a second payment is due. */
const endOf = (seat: boolean) => (seat ? "unless the Cohort opens first" : "until you cancel");

/** A plan a waiting seat ends is charged, the last time, only for the days until then: often the first payment. */
const upTo = (seat: boolean) => (seat ? "up to " : "");

/** "month", "3 months": how often a renewing plan is paid. */
const everyOf = (months: number) => (months === 1 ? "month" : `${months} months`);

/** Read right at the pay button, before paying: that the plan renews, how often, for how much and how to stop
 *  (2027-01-01). {amount}: the price it renews for, less a code that
 *  lasts for good. `free`: free days come first. `byLink`: a parent with no account here, who cancels from the link in
 *  the emails (checkout/parent-pay.ts). `seat`: a Cohort seat waits to open, and the plan ends that day. */
export function renewLine(
  term: ProTerm,
  { byLink = false, free = false, seat = false } = {}
): string {
  const t = PRO_TERMS.find((x) => x.term === term) ?? PRO_TERMS[0];
  const where = byLink ? "from the link in our emails" : "in your account, under Plan";
  if (!t.renews)
    return `One payment for ${t.months} months. It doesn't renew.${free ? ` Cancel in the free days ${where}.` : ""}`;
  return `Renews every ${everyOf(t.months)} for {amount} ${endOf(seat)}. Cancel any time ${where}.`;
}

/** On the page a parent lands on once it is paid: what was paid, or the first payment after the free days. Its day is
 *  a mark the browser fills in, and the words stay true on a later look. */
export function paidWords(
  term: ProTerm,
  was: { paid: string } | { first: string; at: number },
  seat = false
): string {
  const t = PRO_TERMS.find((x) => x.term === term) ?? PRO_TERMS[0];
  const every = `every ${everyOf(t.months)} ${endOf(seat)}`;
  if ("paid" in was)
    return `You paid ${was.paid}. ${t.renews ? `It renews ${every}.` : "It doesn't renew."}`;
  return `You pay nothing until ${dayMark(was.at)}. Then ${was.first}${t.renews ? `, and ${every}.` : " once. It doesn't renew."}`;
}

/** On that page once the plan was canceled: it runs to the end of its free days or of its paid time. */
export const canceledWords = (at: number) =>
  `The plan is canceled. It ends on ${dayMark(at)}, and nothing more is charged.`;

/** Beside the button of the page a parent pays on: what follows today. `day`: the first payment, after free days. */
export function afterLine(term: ProTerm, day: string | null, seat = false): string {
  const t = PRO_TERMS.find((x) => x.term === term) ?? PRO_TERMS[0];
  const price = formatPrice(t.price);
  if (!t.renews)
    return day ? `Then ${price} once on ${day}. It doesn't renew.` : "It doesn't renew.";
  const every = `every ${everyOf(t.months)} ${endOf(seat)}`;
  return day ? `Then ${upTo(seat)}${price} on ${day}, and ${every}.` : `Then ${price} ${every}.`;
}

/** On the screen after the payment page, once the free days have begun. {first}: the first payment, less any code.
 *  Its day is a mark the browser fills in (dates/reader-day.ts). */
export function startedLine(term: ProTerm, now: Date, seat = false): string {
  const once = PRO_TERMS.find((x) => x.term === term)?.renews === false;
  return `Nothing was charged today. Your ${once ? "one" : "first"} payment is ${upTo(seat && !once)}{first} on ${trialEndMark(now)}.`;
}

/** One free trial per card or payment account (src/lib/billing/one-trial.ts), on the payment page. */
export const ONE_TRIAL = {
  /** Right under the payment page's button. {amount} is the first payment, less any promotion code. */
  under: "$0 today, or {amount} today if your card or payment account already had a free trial.",
  /** Once paid, in place of "nothing was charged today". */
  charged:
    "Your card or payment account already had a free trial, so your plan began with its first payment, {amount}.",
} as const;

/** The same three steps, their days left as marks for the browser (dates/reader-day.ts). */
export const trialStepMarks = (term: ProTerm, now: Date, first: string, seat = false) =>
  stepsOf(term, now, (at) => dayMark(at), { first, seat });

/** The payment page's three steps: today, the reminder the day before the first payment
 *  (src/lib/billing/trial-reminder.ts sends it), and the day that payment is taken, with what follows it.
 */
export const trialSteps = (term: ProTerm, now: Date, timeZone?: string, seat = false) =>
  stepsOf(term, now, (at) => sayDays(dayMark(at), timeZone), { seat });

/** `first`: what stands for the first payment where a promotion code can lower it. */
function stepsOf(
  term: ProTerm,
  now: Date,
  day: (at: number) => string,
  { first, seat = false }: { first?: string; seat?: boolean }
) {
  const end = now.getTime() + PRO_TRIAL.days * DAY;
  const t = PRO_TERMS.find((x) => x.term === term) ?? PRO_TERMS[0];
  return [
    {
      when: "Today",
      what: `All of ${PRO_PLAN.name} opens. You pay $0. ${oneTrialRule(PRO_PLAN.name, first ?? formatPrice(t.price))}`,
    },
    {
      when: day(end - DAY),
      what: "We email you a reminder.",
    },
    {
      when: day(end),
      what: `Your ${t.renews ? "first" : "one"} payment, ${upTo(seat && t.renews)}${first ?? formatPrice(t.price)}${
        t.renews
          ? `. Then ${formatPrice(t.price)} every ${everyOf(t.months)} ${endOf(seat)}`
          : ` for ${t.months} months. It doesn't renew`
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
