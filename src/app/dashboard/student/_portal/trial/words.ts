// The free-trial offer's words and numbers (TrialOffer.tsx, TrialBar.tsx), worked out from offer.ts so
// no price or day is written twice. The selling words never mention a card either way (founder,
// 2026-12-20); the line under the terms states the amount and the day it is charged.
import {
  PLAN_RENEWAL,
  PRO_DEFAULT_TERM,
  PRO_LAUNCH,
  PRO_PLAN,
  PRO_TERMS,
  PRO_TRIAL,
  QUESTION_BANK,
  formatPrice,
  proLaunchOn,
  type ProTerm,
} from "@/lib/marketing/offer";
import { PRO_CARD_LINE } from "@/lib/pro-guarantee/words";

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

export interface TermRow {
  term: ProTerm;
  label: string;
  /** What the term comes to a month: "$66". */
  perMonth: string;
  /** What is billed: "$199 every 3 months". */
  billed: string;
  /** The regular price, crossed out before `billed` while the launch price is on. */
  was?: string;
  tag?: string;
  href: string;
}

const LABEL: Record<ProTerm, string> = { year: "12 months", quarter: "3 months", month: "Monthly" };
const TAG: Partial<Record<ProTerm, string>> = { year: "Best value", quarter: "Recommended" };
const BILLED: Record<ProTerm, (price: string) => string> = {
  year: (p) => `${p} once`,
  quarter: (p) => `${p} every 3 months`,
  month: (p) => `${p} every month`,
};

/** The three ways to pay, in the picker's order. */
export function termRows(now: Date): TermRow[] {
  const launch = proLaunchOn(now);
  return PRO_TERMS.map((t) => ({
    term: t.term,
    label: LABEL[t.term],
    perMonth: formatPrice(Math.round(t.price / t.months)),
    billed: BILLED[t.term](formatPrice(t.price)),
    was: launch && t.term === PRO_LAUNCH.term ? formatPrice(PRO_LAUNCH.regularPrice) : undefined,
    tag: TAG[t.term],
    href: `/checkout/start?plan=${PRO_PLAN.id}&term=${t.term}`,
  }));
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

/** The payment page's three steps: what happens today, during the free days, and on the day the
 *  first payment is taken. Only things that really happen (no reminder email is sent yet). */
export function trialSteps(term: ProTerm, now: Date, timeZone?: string) {
  const t = PRO_TERMS.find((x) => x.term === term) ?? PRO_TERMS[0];
  return [
    { when: "Today", what: `All of ${PRO_PLAN.name} opens. You pay $0.` },
    {
      when: `Your ${PRO_TRIAL.days} free days`,
      what: "Take a full-length exam and see your predicted score.",
    },
    {
      when: chargeDay(now, timeZone),
      what: `Your first payment, ${formatPrice(t.price)}. Cancel before then and you pay nothing.`,
    },
  ];
}

export const TRIAL_WORDS = {
  title: `Your next ${PRO_TRIAL.days} days of SAT prep are on us`,
  /** What the trial opens, most wanted first. */
  gets: [
    `${QUESTION_BANK.verifiedCount} SAT questions`,
    `${QUESTION_BANK.proTests} full-length exams`,
    "Your predicted SAT score",
    "Workshops and live office hours every week",
    "A parent portal for your family",
  ],
  guarantee: PRO_CARD_LINE,
  pick: "How to pay after the trial",
  go: "Start my free trial",
  going: "Opening checkout",
  /** The payment page (PayStage.tsx): "$0 today", and its button while it works. */
  today: "today",
  /** The payment page's heading when the plan starts with the free days. */
  payTitle: `${PRO_PLAN.name}, free for ${PRO_TRIAL.days} days`,
  starting: "Starting your trial",
  /** Right under the payment page's button. */
  under: "$0 today. Cancel any time.",
  /** One version of the payment page says the free days where the others say "$0 today". */
  daysFree: `${PRO_TRIAL.days} days free`,
  tryTitle: `Try ${PRO_PLAN.name}`,
  close: "Close",
  was: "was",
  month: "a month",
  /** The bar across the portal for a student on the free plan. */
  bar: `Unlock all of Karman with a ${PRO_TRIAL.days}-day free trial.`,
  barGo: "Start free trial",
} as const;
