// What a Private package's payment page, paid page and email say about it: whom the hours are for, how many, what was
// paid and what comes next (2027-01-01: a parent of three could not see whose hours they were paying for). `student`:
// the first name when someone else pays, null when the student pays for themself. Pure, safe on the client.
import { PRIVATE_PACKAGES } from "@/lib/marketing/offer";

export const hoursWords = (hours: number) => `${hours} ${hours === 1 ? "hour" : "hours"}`;
export const packageHours = (planId: string) =>
  PRIVATE_PACKAGES.find((p) => p.id === planId)?.hours ?? 0;

/** "Private 10 for Liam", "10 hours for Liam". */
export const forStudent = (what: string, student: string | null) =>
  student ? `${what} for ${student}` : what;

/** What happens after paying. `tutored`: they have a tutor already. */
export const packageNext = (student: string | null, tutored: boolean) =>
  tutored
    ? `Next, pick the times in Schedule. The sessions are with ${student ? "the same" : "your"} tutor.`
    : `Next, we choose ${student ? `${student}'s` : "your"} tutor. Then the times to book open in Schedule.`;

/** Read at the pay button. */
export const ONE_PAYMENT = "It's one payment. It doesn't renew.";
/** With it: how long everything in Pro stays open, and what the hours hold up (terms, the founder's rules). */
export const packageTerms = (student: string | null) =>
  `${ONE_PAYMENT} Everything in Pro is open until ${student ? `${student}'s` : "your"} SAT, and for longer while hours are left. ${student ?? "You"} can't take a Cohort seat until the hours are used.`;

/** On the paid page; {amount} is what was paid, less any code. */
export const packagePaid = (hours: number, student: string | null) =>
  `You paid {amount} for ${forStudent(hoursWords(hours), student)}. It's one payment. Nothing more is charged.`;

export interface HoursAdded {
  hours: number;
  /** When, in milliseconds. */
  at: number;
}

/** Read before paying, when hours were added for the same student within the last day, so two parents do not buy the
 *  same hours without knowing (founder, 2027-01-01). They can go on. Null when none were. */
export function justAddedLine(added: readonly HoursAdded[], student: string | null) {
  if (!added.length) return null;
  const last = new Date(Math.max(...added.map((a) => a.at)));
  const zone = { timeZone: "America/Chicago" } as const;
  const time = last.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", ...zone });
  const day = last.toLocaleDateString("en-US", { month: "long", day: "numeric", ...zone });
  const sum = added.reduce((n, a) => n + a.hours, 0);
  const who = student ?? "you";
  const when = `${day} at ${time} Central`;
  const said =
    added.length === 1
      ? `${hoursWords(sum)} ${sum === 1 ? "was" : "were"} just added for ${who}, on ${when}`
      : `${hoursWords(sum)} were added for ${who} in the last day, the latest on ${when}`;
  return `${said}. Pay here only if you want more.`;
}
