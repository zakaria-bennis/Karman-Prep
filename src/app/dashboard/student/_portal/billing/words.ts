/*
 * Every word of Karman's own billing page and its cancel step (founder, 2026-12-05), in one place so
 * he can read and approve them together. None of these ship until he says yes; the three designs on
 * /dev/shell/billing all use the same words, so he judges the layout, not the copy.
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
  receipts: "Receipts",
  receipt: "Receipt",
  paid: (cents: number) => `Paid ${money(cents)}`,
  nextPaid: (cents: number) => `Next payment, ${money(cents)}`,
  cancelRow: "Cancel plan",
  cancel: "Cancel",

  sadTitle: "We're sad to see you go",
  sadLine: (day: string) => `Your plan stays on until ${day}, and you won't be charged again.`,
  why: "Why are you leaving?",
  note: "Anything else? (optional)",
  keep: "Keep my plan",
  confirm: "Cancel my plan",
  pickFirst: "Pick a reason first.",

  endsTitle: (day: string) => `Your plan ends on ${day}`,
  endsShort: "Plan ends",
  noMore: "No more payments.",
  endsLine: (day: string) => `Changed your mind? Keep it and it renews on ${day}.`,
  doneCancel: (day: string) => `Done. Your plan ends on ${day}.`,
  doneKeep: (day: string) => `Kept. Your plan renews on ${day}.`,

  newCard: "New card",
  saveCard: "Save card",
  neverMind: "Never mind",
  cardSaved: "Card saved.",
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
