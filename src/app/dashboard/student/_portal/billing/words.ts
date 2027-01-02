/*
 * Every word of Karman's own billing page and its cancel step (founder, 2026-12-05), in one place so
 * he can read and approve them together. Cancelling stops the next payment and the plan runs to the
 * end of the time paid for, with no refund for that time (PLAN_RENEWAL in offer.ts, /refunds).
 */
import { KARMAN_ZONE } from "@/lib/dates/test-day";
import { PRO_GUARANTEE } from "@/lib/marketing/offer";
import type { BillingView, CancelReason } from "@/lib/portal/billing-model";

const BRANDS: Record<string, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  discover: "Discover",
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** The reader's own zone in their browser, as the payment page says it (dates/reader-day.ts: two zones named two days
 *  for one payment, 2027-01-02). Karman's own on the server. */
const HERE = typeof window === "undefined" ? KARMAN_ZONE : undefined;

/** "January 4, 2027": a moment on the reader's day; a bare date as it stands. */
export const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: iso.length > 10 ? HERE : "UTC",
  });

/** "$39", or "$39.50" when there are cents. */
export const money = (cents: number) =>
  `$${(cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;

export const WORDS = {
  plan: "Plan",
  next: "Next payment",
  /** In the free days nothing has been paid: the day above is the first payment. */
  first: "First payment",
  freeDays: "Your free trial is on. You haven't paid anything yet.",
  /** The 12-month plan is one payment that does not renew: its day is the last one paid for. */
  paidThrough: "Paid through",
  due: "Payment due",
  card: "Card",
  cardName: (brand: string, last4: string) => `${BRANDS[brand] ?? "Card"} ending in ${last4}`,
  expires: (month: number, year: number) => `Expires ${MONTHS[month - 1]} ${year}`,
  change: "Change",
  noCard: "No card on file",
  add: "Add",
  receipts: "Receipts",
  receipt: "Receipt",
  paid: (cents: number) => `Paid ${money(cents)}`,
  length: "How long",
  lengthChange: "Change length",
  lengthNext: (price: string, day: string) => `Changes to ${price} on ${day}`,
  lengthWhen: (day: string) =>
    `The new length starts at your next payment, on ${day}. Nothing is charged today.`,
  lengthSave: "Save",
  doneLength: (day: string) => `Done. The new length starts on ${day}.`,
  /** Canceled on another device while the length was picked here. */
  lengthEnded: "This plan was canceled on another page, so its length didn't change.",
  /** Beside a waiting Cohort seat: the plan then ends with it, and a plan that ends has no length to pick. */
  lengthOneWay: "You can't go back to 12 months after this.",
  lengthWhenFree: (day: string) =>
    `Your free days stay as they are. Your first payment, on ${day}, is for the new length.`,
  doneLengthFree: (day: string) => `Done. Your first payment, on ${day}, is for the new length.`,
  doneLengthKept: "Done. Your plan stays as it is.",

  cancelRow: "Cancel plan",
  cancel: "Cancel",

  sadTitle: "We're sad to see you go",
  /** `free`: in the free days nothing was charged yet. */
  sadLine: (day: string, name?: string, free = false) =>
    `If you cancel, ${name ? `${name}'s` : "your"} plan stays on until ${day}, and you won't be charged for it${free ? "" : " again"}.`,
  /** A plan whose last payment failed: it is off until that is paid, and the payment is still owed. */
  sadLineOwing: (day: string, cents: number) =>
    `Your plan is paused, because your last payment of ${money(cents)} didn't go through. It is still owed for the time until ${day}. You won't be charged for any time after that.`,
  /** A 12-month plan whose one payment failed: canceling ends the plan and that payment at once. */
  sadLineUnpaid: "Your plan ends now, and we won't try your last payment again.",
  /** Pro from a school, a tutor or a code, which this plan's end leaves as it is. */
  stays: (parent: boolean, { from, until }: NonNullable<BillingView["stays"]>) =>
    `${from === "other" ? "The other Pro on" : "The Pro from"} ${parent ? "their" : "your"} ${from === "other" ? "account" : from} stays on${until ? ` until ${dayOf(until)}` : ""}.`,
  /** Canceled while a Cohort seat waits: the days between the two. */
  gap: (parent: boolean, opens: string) =>
    `${parent ? "Their" : "Your"} Cohort opens on ${opens}. There is no Pro between the two days.`,
  /** The guarantee asks for its days of Pro in a row. */
  sadGuarantee: `The score guarantee needs ${PRO_GUARANTEE.windowDays} days of Pro in a row. It ends if Pro stops before that.`,
  why: "Why are you leaving?",
  note: "Anything else? (optional)",
  keep: "Keep my plan",
  confirm: "Cancel my plan",
  pickFirst: "Pick a reason first.",

  endsShort: "Plan ends",
  /** Under "Plan ends" when a Cohort seat ends it. `renews`: a payment is still to come before that; `more`: and it is a
   *  whole one, so others follow it (2027-01-01: a monthly plan named one day and was billed on two). */
  endsWithCohort: (parent: boolean, renews: boolean, more: string | null = null) =>
    `${parent ? "The" : "Your"} Cohort opens that day and includes everything in it.${renews ? (more ? ` It's billed ${more} until then, and the last payment covers only the days left.` : " The last payment before then covers only the days left.") : ""}`,
  /** `once`: the 12 months in their free days, whose one payment is still to come. */
  endsLine: (
    day: string,
    { once, free, sum }: { once?: boolean; free?: boolean; sum?: string } = {}
  ) =>
    once
      ? `Changed your mind? Keep it and your one payment${sum ? `, ${sum},` : ""} is taken on ${day}.`
      : sum || free
        ? `Changed your mind? Keep it and your ${free ? "first" : "next"} payment${sum ? `, ${sum},` : ""} is on ${day}.`
        : `Changed your mind? Keep it and it renews on ${day}.`,
  /** Beside it, with a Cohort seat waiting: the whole price stood there, and a part of it was taken (2027-01-01).
   *  `more`: how often it is billed until then, when that payment is not the last. */
  keptUntil: (parent: boolean, day: string, more: string | null = null) =>
    `${more ? `It's billed ${more} until ${day}` : `It then ends on ${day}`}, when ${parent ? "the" : "your"} Cohort opens, and the last payment ${more ? "" : "before then "}covers only the days left.`,
  doneCancel: (day: string) => `Done. Your plan ends on ${day}.`,
  doneEnded: "Done. Your plan has ended.",
  doneKeep: (
    day: string,
    { once, free, sum }: { once?: boolean; free?: boolean; sum?: string } = {}
  ) =>
    `Kept. Your ${once ? "one" : free ? "first" : "next"} payment${sum ? `, ${sum},` : ""} is on ${day}.`,

  saveCard: "Save card",
  saveAndPay: (amount: string) => `Save and pay ${amount} now`,
  duePaid: (cents: number) => `Card saved, and your ${money(cents)} payment went through.`,
  duePaidMore: (paid: number, left: number) =>
    `Card saved, and your ${money(paid)} payment went through. An earlier payment of ${money(left)} is still owed.`,
  dueNow: (cents: number) =>
    `Card saved. A payment of ${money(cents)} is now due. Change your card again to pay it.`,
  dueConfirm: (cents: number) =>
    `Your card is saved. Your bank wants you to approve the ${money(cents)} payment.`,
  approve: "Approve it",
  dueUnknown: (cents: number) =>
    `Your card is saved, but we couldn't confirm the ${money(cents)} payment. Check again in a minute.`,
  dueDeclined: (cents: number) =>
    `Your card is saved, but your bank declined the ${money(cents)} payment. Try another card, or call your bank.`,
  neverMind: "Never mind",
  paused:
    "Your plan is paused, because a payment for it is disputed at the bank. It comes back if the dispute is withdrawn or the bank decides for Karman. You are not charged meanwhile.",
  cardSaved: "Card saved for Pro.",
  cardNotOpened: "The card form didn't open. Try again in a moment.",
  tryAgain: "Try again",
  cardNotSaved: "That card wasn't saved. Try again.",

  /** Stripe could not be read: the plan still shows, and nothing is changed. */
  trouble: "Your card and receipts didn't load. Try again in a moment.",
  pastDue:
    "Your last payment didn't go through. Your plan is paused until you change your card and pay.",
  noReceipts: "No receipts for this plan yet.",
  failed: "That didn't go through, and your plan hasn't changed. Try again.",
} as const;

/** The reasons, in the order shown (keys in billing-model.ts). */
export const REASON_WORDS: Record<CancelReason, string> = {
  test_done: "My SAT is done",
  too_expensive: "It costs too much",
  not_using: "I'm not using it enough",
  missing: "Something I needed was missing",
  switched: "I'm using something else",
  hard_to_use: "It was hard to use",
  other: "Something else",
};
