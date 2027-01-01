/* The emails about chat, about what a family bought, and the payer's copies about Pro, for samples.ts. All made up. */
import { claimLine } from "@/lib/portal/settings-rules";
import { CANCEL_PRIVATE, HOW_TO_CANCEL } from "@/lib/plans/cancel-words";
import { reportRefused, scholarshipAnswer } from "./answers";
import { announcement, chatWaiting } from "./chat";
import { bought, claimAnswered, proEnded, proStarted } from "./family-news";
import type { Row } from "./samples";
import { URL } from "./samples-tutor";

const pro = { student: "Maya", plan: "Pro", url: URL };

export const NEWS_ROWS: Row[] = [
  [
    "student",
    "Money",
    "scholarship-answer",
    "A scholarship claim is decided or paid",
    "mail/tell-answers.ts",
    scholarshipAnswer({
      first: "Maya",
      status: "approved",
      said: claimLine(
        {
          id: "c",
          cohortId: "c",
          status: "approved",
          submittedAt: "2027-03-20T15:00:00Z",
          reviewReason: null,
          refundCents: null,
          bonusCents: null,
        },
        ""
      ),
      url: URL,
    }),
  ],
  [
    "student",
    "Money",
    "report-refused",
    "You mark their score report fake",
    "mail/tell-answers.ts",
    reportRefused({ first: "Maya", url: URL }),
  ],
  [
    "student",
    "Chat",
    "chat-waiting",
    "A message sat unread for 3 hours, once a day at most",
    "mail/runs/chat.ts",
    chatWaiting({ from: ["Elena"], count: 2, url: URL }),
  ],
  [
    "student",
    "Chat",
    "announcement",
    "Their tutor posts an announcement",
    "mail/runs/chat.ts",
    announcement({
      tutor: "Elena",
      words:
        "Bring your last practice test on Wednesday. We'll go over the three hardest questions.",
      url: URL,
    }),
  ],
  [
    "tutor",
    "Karman tutors",
    "chat-waiting",
    "A message sat unread for 3 hours, once a day at most",
    "mail/runs/chat.ts",
    chatWaiting({ from: ["Maya", "Ben"], count: 3, url: URL }),
  ],
  [
    "parent",
    "Chat",
    "chat-waiting",
    "An answer to them sat unread for 3 hours, once a day at most",
    "mail/runs/chat.ts",
    chatWaiting({ from: ["Elena"], count: 1, url: URL }),
  ],
  [
    "parent",
    "Money",
    "bought",
    "They pay for Private hours or a Cohort on an account",
    "billing/bought.ts",
    bought({
      student: "Maya",
      what: "Private 10",
      paid: "$1,495",
      next: "Next, we choose Maya's tutor. Then the times to book open in Schedule.",
      button: "Open Schedule",
      url: URL,
      cancel: `${CANCEL_PRIVATE} ${HOW_TO_CANCEL}`,
    }),
  ],
  [
    "parent",
    "Money",
    "pro-started",
    "Pro starts and a parent pays for it",
    "billing/pro-payer.ts",
    proStarted(pro),
  ],
  ["parent", "Money", "plan-ended", "The Pro they pay for ends", "mail/billing.ts", proEnded(pro)],
  [
    "parent",
    "Money",
    "claim-answered",
    "The guarantee claim on the Pro they pay for is answered",
    "billing/pro-payer.ts",
    claimAnswered({
      student: "Maya",
      answer: { reason: "The score report is from a test taken before Pro started." },
      url: URL,
    }),
  ],
];
