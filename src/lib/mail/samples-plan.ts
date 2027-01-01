/* The emails about a plan's own news, for samples.ts. All made up. */
import { schoolCallAsked } from "./answers";
import * as news from "./plan-news";
import type { Row } from "./samples";
import { URL } from "./samples-tutor";

const plan = { plan: "Pro", url: URL };
const about = { what: "Cohort", url: URL };

const BOTH: Row[] = (["student", "parent"] as const).flatMap((to): Row[] => {
  const student = to === "parent" ? "Maya" : null;
  return [
    [
      to,
      "Money",
      "renewal-coming",
      "A week before 3 months of Pro renew, or 12 months end",
      "billing/renewal-notice.ts",
      news.renewsSoon({ ...plan, student, amount: "$199", day: "April 4", covers: "3 months" }),
    ],
    [
      to,
      "Money",
      "plan-canceled",
      "Whoever pays cancels Pro",
      "mail/plan-told.ts",
      news.planCanceled({ ...plan, student, day: "April 4" }),
    ],
    [
      to,
      "Money",
      "plan-paused",
      "A payment is disputed at the bank",
      "mail/plan-told.ts",
      news.planPaused({ ...about, student, amount: "$995" }),
    ],
    [
      to,
      "Money",
      "plan-back",
      "That dispute ends and the plan comes back",
      "mail/plan-told.ts",
      news.planBack({ ...about, student }),
    ],
  ];
});

export const PLAN_ROWS: Row[] = [
  ...BOTH,
  [
    "student",
    "Money",
    "payment-coming",
    "Three days before an installment, when they pay alone",
    "mail/billing.ts",
    news.installmentSoon({
      ...about,
      amount: "$300",
      day: "January 18",
      left: "One more payment of $300",
    }),
  ],
  [
    "student",
    "Money",
    "plan-closed",
    "Someone else paid, and all of it is refunded",
    "mail/plan-told.ts",
    news.planClosed({ ...about, first: "Maya" }),
  ],
  [
    "tutor",
    "Karman tutors",
    "student-refunded",
    "Their student's plan is refunded",
    "mail/plan-told.ts",
    news.studentRefunded({ ...about, student: "Maya", chat: true }),
  ],
  [
    "tutor",
    "Schools",
    "school-card-failed",
    "A school's yearly payment fails",
    "mail/plan-told.ts",
    news.schoolCardFailed({
      school: "Lakeside High",
      amount: "$960",
      retry: "January 8",
      url: URL,
    }),
  ],
  [
    "tutor",
    "Schools",
    "school-call",
    "A school asks for a call",
    "(site)/schools/school-call-actions.ts",
    schoolCallAsked(),
  ],
];
