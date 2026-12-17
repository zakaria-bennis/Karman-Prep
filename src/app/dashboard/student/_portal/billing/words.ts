/*
 * Every word of Karman's own billing page and its cancel step (founder, 2026-12-05), in one place so
 * he can read and approve them together. Cancelling stops the next payment and the plan runs to the
 * end of the time paid for, with no refund for that time (PLAN_RENEWAL in offer.ts, /refunds).
 */
import type { CancelReason } from "@/lib/portal/billing-model";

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

/** "January 4, 2027", read in UTC so a date never slips a day in another time zone. */
export const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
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
  card: "Card",
  cardName: (brand: string, last4: string) => `${BRANDS[brand] ?? "Card"} ending in ${last4}`,
  expires: (month: number, year: number) => `Expires ${MONTHS[month - 1]} ${year}`,
  change: "Change",
  noCard: "No card on file",
  add: "Add",
  receipts: "Receipts",
  receipt: "Receipt",
  paid: (cents: number) => `Paid ${money(cents)}`,
  cancelRow: "Cancel plan",
  cancel: "Cancel",

  sadTitle: "We're sad to see you go",
  sadLine: (day: string) => `Your plan stays on until ${day}, and you won't be charged again.`,
  /** A plan whose last payment failed: that payment is still owed, so "never again" would be untrue. */
  sadLineOwing: (day: string, cents: number) =>
    `Your plan stays on until ${day}. Your last payment of ${money(cents)} didn't go through and is still owed. You won't be charged for any time after that.`,
  why: "Why are you leaving?",
  note: "Anything else? (optional)",
  keep: "Keep my plan",
  confirm: "Cancel my plan",
  pickFirst: "Pick a reason first.",

  endsShort: "Plan ends",
  endsLine: (day: string) => `Changed your mind? Keep it and it renews on ${day}.`,
  doneCancel: (day: string) => `Done. Your plan ends on ${day}.`,
  doneKeep: (day: string) => `Kept. Your plan renews on ${day}.`,
  /** Kept, and the switch to Practice set before the cancel comes back. */
  doneKeepSwitch: (day: string) =>
    `Kept. Your plan changes to Practice on ${day}, as you set before.`,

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
  cardSaved: "Card saved.",
  cardNotOpened: "The card form didn't open. Try again in a moment.",
  cardNotSaved: "That card wasn't saved. Try again.",

  /* changing the plan (PlanChange.tsx): every amount charged today is Stripe's own preview */
  changeTitle: "Change plan",
  upgrade: "Upgrade",
  switchDown: "Switch",
  today: "Today",
  todayNote: "For Pro until your next payment, less what's left of Practice",
  then: "Then",
  thenLine: (price: string, day: string) => `${price} from ${day}`,
  payAndUpgrade: (cents: number) => (cents > 0 ? `Pay ${money(cents)} and upgrade` : "Upgrade now"),
  upgraded: "Done. You're on Pro now.",
  upgradeDeclined: (cents: number) =>
    `Your bank declined the ${money(cents)} payment. Nothing was charged, and you're still on Practice.`,
  upgradeConfirm: (cents: number) =>
    `Your bank wants you to approve the ${money(cents)} payment. Pro opens once it's approved.`,
  upgradeWaiting:
    "Your bank wants you to approve the upgrade's payment. Pro opens once it's approved.",
  approved: "I've approved it",
  upgradeProcessing: "Your upgrade's payment is being processed. Pro opens once it clears.",
  upgradeDeclinedLater:
    "Your bank declined the payment. Nothing was charged, and you're still on Practice.",
  notYet: "It isn't approved yet. Approve it on the payment page, then check again.",
  upgradeUnknown: "We couldn't confirm the upgrade yet. Check again in a minute.",
  checkAgain: "Check again",
  priceMoved: (cents: number) => `The amount changed to ${money(cents)}. Check it, then pay.`,
  downLine: (price: string, day: string) =>
    `Your plan changes to Practice on ${day}, at ${price}. Nothing is charged or refunded now, and Pro stays on until then.`,
  downConfirm: "Switch to Practice",
  downSet: "Changes to Practice",
  downSetLine: "Pro stays on until then. Changed your mind?",
  keepPro: "Keep Pro",
  doneDown: (day: string) => `Done. Your plan changes to Practice on ${day}.`,
  doneKeepPro: "Kept. Your plan stays Pro.",

  /** Stripe could not be read: the plan still shows, and nothing is changed. */
  trouble: "Your card and receipts didn't load. Try again in a moment.",
  pastDue: "Your last payment didn't go through. Change your card to keep your plan.",
  noReceipts: "No receipts yet.",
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
