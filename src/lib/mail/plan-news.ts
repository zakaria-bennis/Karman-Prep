/*
 * The emails about a plan: one about to renew or end, canceled, paused at the bank, refunded, and a school's
 * payment that failed. `student` is the child's name for a parent, null for the student. Pure.
 */
import { ASK, type Mail } from "./mail";

const whose = (student: string | null, plan: string) =>
  student ? `${student}'s ${plan}` : `Your ${plan}`;

/** Three days before an installment, to a student who pays alone. */
export const installmentSoon = (p: {
  what: string;
  amount: string;
  day: string;
  left: string;
  url: string;
}): Mail => ({
  subject: `${p.amount} on ${p.day} for your ${p.what}`,
  peek: p.left,
  picture: "lake-day",
  title: `Your next payment is ${p.day}`,
  body: [
    {
      facts: [
        ["Amount", p.amount],
        ["For", `Your ${p.what}`],
        ["After this", p.left],
      ],
    },
    "There's nothing to do if your card is still good.",
    { button: "Open my plan", href: p.url },
  ],
  foot: ASK,
});

/** A payment that had been declined went through. */
export const paymentThrough = (p: {
  student: string | null;
  what: string;
  amount: string;
  url: string;
}): Mail => ({
  subject: p.student
    ? `Your payment for ${p.student}'s ${p.what} went through`
    : "Your payment went through",
  peek: "There's nothing left to do.",
  picture: "lake-day",
  title: p.student ? "The payment went through" : "Your payment went through",
  body: [
    `The ${p.amount} for ${p.student ? `${p.student}'s` : "your"} ${p.what} is paid. The plan is on, and there's nothing left to do.`,
    { button: "Open the plan", href: p.url },
  ],
  foot: ASK,
});

/** A week before a 3-month plan renews. */
export const renewsSoon = (p: {
  student: string | null;
  plan: string;
  amount: string;
  day: string;
  /** "3 months", "month": what the payment is for. */
  covers: string;
  url: string;
}): Mail => ({
  subject: `${whose(p.student, p.plan)} renews ${p.day}`,
  peek: `${p.amount} for the next ${p.covers}.`,
  picture: "lake-day",
  title: `${whose(p.student, p.plan)} renews ${p.day}`,
  body: [
    `That day ${p.amount} is taken for the next ${p.covers}. There's nothing to do to keep it.`,
    "Done with it? Cancel before then with the button below and you pay nothing more.",
    { button: "Open the plan", href: p.url },
  ],
  foot: ASK,
});

/** A week before a 12-month plan is over. It never renews. */
export const yearEndsSoon = (p: {
  student: string | null;
  plan: string;
  day: string;
  url: string;
}): Mail => ({
  subject: `${whose(p.student, p.plan)} ends ${p.day}`,
  peek: "It doesn't renew, so nothing is charged.",
  picture: "lake-day",
  title: `${p.student ? `${p.student}'s` : "Your"} 12 months are nearly over`,
  body: [
    `${p.plan} stays on until ${p.day}. It doesn't renew, so nothing is charged.`,
    `After that ${p.student ?? "you"} can keep going on the free plan, and all the work is still there.`,
    { button: "Open the plan", href: p.url },
  ],
  foot: ASK,
});

export const planCanceled = (p: {
  student: string | null;
  plan: string;
  day: string;
  url: string;
}): Mail => ({
  subject: `${whose(p.student, p.plan)} is canceled`,
  peek: `It stays on until ${p.day}. Nothing more is charged.`,
  picture: "river-night",
  title: `${whose(p.student, p.plan)} is canceled`,
  body: [
    `It stays on until ${p.day}, and nothing more is charged.`,
    "Changed your mind? You can keep it any time before then.",
    { button: "Open the plan", href: p.url },
  ],
  foot: ASK,
});

/** A payment is disputed at the bank: what it paid for is off until that is settled. */
export const planPaused = (p: {
  student: string | null;
  what: string;
  amount: string;
  url: string;
}): Mail => ({
  subject: `${whose(p.student, p.what)} is paused`,
  peek: "A payment for it is disputed at the bank.",
  picture: "river-night",
  title: `${whose(p.student, p.what)} is paused`,
  body: [
    `The bank was asked to take back the ${p.amount} payment, so what it paid for is paused until that is settled.`,
    `${p.student ? `${p.student}'s` : "Your"} work is all still there. If the dispute was a mistake, the person who paid can ask the bank to withdraw it.`,
    { button: "Open Karman", href: p.url },
  ],
  foot: ASK,
});

export const planBack = (p: { student: string | null; what: string; url: string }): Mail => ({
  subject: `${whose(p.student, p.what)} is back on`,
  peek: "The dispute at the bank is over.",
  picture: "lake-day",
  title: `${whose(p.student, p.what)} is back on`,
  body: [
    "The dispute at the bank is over, and everything it had paused is open again.",
    { button: "Open Karman", href: p.url },
  ],
  foot: ASK,
});

/** To the student, when someone else paid and the whole payment went back. */
export const planClosed = (p: { first: string | null; what: string; url: string }): Mail => ({
  subject: `Your ${p.what} has closed`,
  peek: "The payment for it was refunded.",
  picture: "river-night",
  title: `Your ${p.what} has closed`,
  body: [
    `${p.first ? `${p.first}, the` : "The"} payment for it was refunded, so it has closed. The work you did is still there.`,
    { button: "Open Karman", href: p.url },
  ],
  foot: ASK,
});

/** To their tutor. `chat`: the class's chat with the student has closed too. */
export const studentRefunded = (p: {
  student: string;
  what: string;
  chat: boolean;
  url: string;
}): Mail => ({
  subject: `${p.student}'s ${p.what} was refunded`,
  peek: `${p.student}'s plan with you has closed.`,
  picture: "river-night",
  title: `${p.student}'s ${p.what} was refunded`,
  body: [
    `The plan has closed${p.chat ? ", and so has your chat" : ""}.`,
    p.chat
      ? "The class goes on as before."
      : "If a session is still booked, leave it as it is until we write to you about it.",
    { button: "Open my students", href: p.url },
  ],
  foot: ASK,
});
