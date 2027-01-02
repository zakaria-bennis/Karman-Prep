/*
 * What a family hears about what they bought: the one email after Private hours or a Cohort is paid for, and the
 * payer's own copies of the student's emails about Pro (it started, it ended, a claim was answered). Pure.
 */
import { SUPPORT } from "@/lib/tutor-parent/model";
import { ASK, capital, type Mail } from "./mail";

/** After a payment for Private hours or a Cohort on an account: one shared email (founder, 2026-12-30). */
export const bought = (p: {
  /** Null when the student paid for it themselves. */
  student: string | null;
  /** "Private 10", "3 Private hours", "9-week Cohort". */
  what: string;
  /** "$995", or "$95 today, then 3 payments of $300". */
  paid: string;
  /** What comes next, a whole sentence, and the button that does it. */
  next: string;
  button: string;
  url: string;
}): Mail => ({
  subject: `${p.student ? `${p.student}'s` : "Your"} ${p.what}: paid, and what comes next`,
  peek: p.next,
  picture: "clouds-day",
  title: p.student ? `${p.student} is all set` : "You're all set",
  body: [
    {
      facts: [
        ["Plan", p.what],
        ...(p.student ? ([["For", p.student]] as [string, string][]) : []),
        ["Paid", p.paid],
      ],
    },
    p.next,
    { button: p.button, href: p.url },
  ],
  foot: ASK,
});

export const proStarted = (p: { student: string; plan: string; url: string }): Mail => ({
  subject: `${p.plan} is on for ${p.student}`,
  peek: "Here's what it opens, and where to find the plan.",
  picture: "clouds-day",
  title: `${p.student} has ${p.plan}`,
  body: [
    `Everything in ${p.plan} is open on ${p.student}'s account. They heard from us too, with where to start.`,
    "The payments, the card and the way to cancel are all on one page.",
    { button: "Open the plan", href: p.url },
  ],
  foot: "Keep this email: its button opens the plan whenever you need it.",
});

export const proEnded = (p: {
  student: string;
  plan: string;
  /** The plan the student bought, which has everything in the one that ended. */
  instead?: string | null;
  url: string;
}): Mail => ({
  subject: `${p.student}'s ${p.plan} has ended`,
  peek: "Nothing more is charged. Their work is saved.",
  picture: "river-night",
  title: `${p.student}'s ${p.plan} has ended`,
  body: [
    p.instead
      ? `Nothing more is charged for it. ${p.student} bought ${p.instead}, which includes everything in ${p.plan}, so your plan ended. Everything they did is saved.`
      : `Nothing more is charged. ${p.student} is on the free plan now, and everything they did is saved.`,
    { button: "Open the plan", href: p.url },
  ],
  foot: "Something we should have done better? Reply and tell us.",
});

export const claimAnswered = (p: {
  student: string;
  answer: { gives: string } | { reason: string };
  url: string;
  /** What the button says, when it does not open the plan they pay for. */
  open?: string;
}): Mail => {
  const yes = "gives" in p.answer;
  return {
    subject: yes
      ? `${p.student}'s guarantee claim is approved`
      : `About ${p.student}'s guarantee claim`,
    peek: yes
      ? "We checked the score report."
      : "We checked it, and here is why it was not approved.",
    picture: yes ? "river-day" : "river-night",
    title: yes ? "The claim is approved" : "The claim was not approved",
    body: [
      yes
        ? `We checked the score report, and ${p.student} did everything the guarantee asks.`
        : "We checked the score report and the claim. This is the reason:",
      "gives" in p.answer ? capital(p.answer.gives) : { quote: p.answer.reason, from: SUPPORT },
      !yes && "If you think we got it wrong, reply to this email and tell us.",
      { button: p.open ?? "Open the plan", href: p.url },
    ],
    foot: ASK,
  };
};
