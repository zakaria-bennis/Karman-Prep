// The free-trial offer's words and numbers (TrialOffer.tsx, TrialBar.tsx), worked out from offer.ts so
// no price or day is written twice. The selling words never mention a card either way (founder,
// 2026-12-20); the line under the terms states the amount and the day it is charged.
import {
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

/** On the screen after the payment page, once the free days have begun. */
export function startedLine(term: ProTerm, now: Date, timeZone?: string): string {
  const t = PRO_TERMS.find((x) => x.term === term) ?? PRO_TERMS[0];
  return `Nothing was charged today. Your first payment is ${formatPrice(t.price)} on ${chargeDay(now, timeZone)}.`;
}

/** The payment page's three steps: today, the reminder the day before the first payment
 *  (src/lib/billing/trial-reminder.ts sends it), and the day that payment is taken. */
export function trialSteps(term: ProTerm, now: Date, timeZone?: string) {
  const t = PRO_TERMS.find((x) => x.term === term) ?? PRO_TERMS[0];
  return [
    { when: "Today", what: `All of ${PRO_PLAN.name} opens. You pay $0.` },
    {
      when: chargeDay(new Date(now.getTime() - DAY), timeZone),
      what: "We email you a reminder.",
    },
    {
      when: chargeDay(now, timeZone),
      what: `Your first payment, ${formatPrice(t.price)}. Cancel before then and you pay nothing.`,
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
  /** Right under the payment page's button. */
  under: "$0 today. Cancel any time.",
  /** Under the offer's card: closes it. */
  later: "Not now",
  /** The column of plans, and the Private card's switch, for a screen reader. */
  plans: "Plans",
  hours: "Private plan",
  /** A closed plan's row: its one line, and Private's name and "from" before its lowest price. */
  rows: {
    pro: "Practice on your own",
    cohort: "A live class with a tutor",
    private: "Your own tutor, one on one",
  },
  private: "Private",
  from: "from",
  /** The other look: one link under Pro's card, to the Pricing page. */
  more: "Want a tutor? See Cohort and Private",
  /** The bar across the portal for a student on the free plan. */
  bar: `Unlock all of Karman with a ${PRO_TRIAL.days}-day free trial.`,
  barGo: "Start free trial",
} as const;
