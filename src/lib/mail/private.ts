/*
 * The emails around a Private order (src/lib/private-orders): the founder's link to a family, the payer once it
 * is paid, and the student whose hours are waiting. Sent the moment each happens. Pure.
 */
import { ASK, type Mail } from "./mail";

/** The founder presses "Email it" on a contact's card. */
export const familyLink = (p: {
  title: string;
  who: string;
  hours: string;
  total: string;
  first: string | null;
  until: string;
  url: string;
}): Mail => ({
  subject: "Your private tutoring is ready to start",
  peek: `${p.hours} for ${p.who}.`,
  picture: "lake-day",
  title: p.title,
  body: [
    {
      facts: [
        ["Hours", p.hours],
        ["For", p.who],
        ...(p.first ? ([["First session", p.first]] as const) : []),
        ["Total", p.total],
      ],
    },
    { button: "See and pay", href: p.url },
    `This link works until ${p.until}.`,
  ],
  foot: ASK,
});

/** Paid. `call`: where they pick their call; else (the call is behind them) where their account is made. */
export const hoursPaid = (p: {
  hours: string;
  /** The students who still have to open their invitation. */
  invited: string | null;
  call: string | null;
  portal: string;
}): Mail => ({
  subject: "Your private tutoring is paid",
  peek: p.call ? "Next, pick a time for your call." : "Next, we match you with a tutor.",
  picture: "clouds-day",
  title: p.call ? "Pick a time for your call" : "We're matching you with a tutor",
  body: [
    `${p.hours} of private tutoring are paid.`,
    p.invited && `We emailed ${p.invited} an invitation. The hours wait for them until they join.`,
    p.call
      ? { button: "Pick a time", href: p.call }
      : { button: "Open my parent portal", href: p.portal },
  ],
  foot: ASK,
});

export const hoursWaiting = (p: { payer: string | null; hours: string; url: string }): Mail => ({
  subject: p.payer ? `${p.payer} got you a tutor` : "Your tutoring is waiting",
  peek: `${p.hours} of private tutoring, one-on-one.`,
  picture: "river-day",
  title: p.payer ? `${p.payer} got you a tutor` : "Your tutoring is waiting",
  body: [
    `${p.hours} of private tutoring, one-on-one. Make your account and we'll match you with a tutor.`,
    { button: "Get started", href: p.url },
  ],
  foot: ASK,
});
