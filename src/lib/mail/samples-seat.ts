/* The emails about paying for a Cohort seat, for samples.ts. All made up. */
import type { Row } from "./samples";
import { URL } from "./samples-tutor";
import { paidTwice, seatToPay } from "./seat";

export const SEAT_ROWS: Row[] = [
  [
    "parent",
    "Money",
    "seat-to-pay",
    "A student presses Send this to my parent",
    "(site)/reserve/actions.ts",
    seatToPay({
      student: "Maya",
      what: "The 9-week cohort for the May 1 SAT",
      amount: "$95",
      later: "3 payments of $300",
      url: URL,
    }),
  ],
  [
    "parent",
    "Money",
    "paid-twice",
    "One seat is paid for from two pages",
    "reserve/duplicate.ts",
    paidTwice({ student: "Maya", amount: "$995" }),
  ],
];
