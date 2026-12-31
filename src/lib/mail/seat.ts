/* Two emails about paying for a Cohort seat: a student sends it to their parent, and a seat paid twice. Pure. */
import { ASK, type Mail } from "./mail";

export const seatToPay = (p: {
  student: string;
  /** "The 9-week cohort for the March 6 SAT". */
  what: string;
  amount: string;
  /** "Then 3 payments of $300", or null when it is paid at once. */
  later: string | null;
  url: string;
}): Mail => ({
  subject: `${p.student} asked you to pay for a seat`,
  peek: `${p.amount} today for a live SAT class.`,
  picture: "clouds-day",
  title: `${p.student} picked a class`,
  body: [
    `${p.student} is reserving a seat with Karman and asked you to pay for it.`,
    {
      facts: [
        ["Class", p.what],
        ["Today", p.amount],
        ...(p.later ? ([["After that", p.later]] as [string, string][]) : []),
      ],
    },
    "The seat is theirs once it's paid.",
    { button: "Review and pay", href: p.url },
  ],
  foot: ASK,
});

export const paidTwice = (p: { student: string; amount: string | null }): Mail => ({
  subject: `${p.student}'s seat was paid for twice`,
  peek: "The second payment comes back to you.",
  picture: "river-day",
  title: "You paid twice, so one comes back",
  body: [
    `${p.student}'s seat was paid for from two pages. The seat is saved, and we'll refund the second payment${p.amount ? ` of ${p.amount}` : ""}.`,
    "There's nothing you need to do.",
  ],
  foot: ASK,
});
