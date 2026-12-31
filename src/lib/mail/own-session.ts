/* An outside tutor added, moved, canceled or marked missed a session of their own: the words, to the student and to
 * the parents. Pure. */
import type { Mail } from "./mail";
import type { Session } from "./student";

export const ownMoved = (p: {
  to: "student" | "parent";
  student: string;
  tutor: string;
  session: Session;
  /** When it was. */
  was: string;
  /** How many of the weeks after it moved the same way. */
  later: number;
  joinUrl: string | null;
  url: string;
}): Mail => {
  const mine = p.to === "student";
  return {
    subject: mine
      ? `New time: ${p.session.day} with ${p.tutor}`
      : `${p.student}'s session has a new time: ${p.session.day}`,
    peek: `${p.session.time}. It was ${p.was}.`,
    picture: "lake-day",
    title: mine ? "Your session moved" : `${p.student}'s session has a new time`,
    body: [
      {
        session: {
          ...p.session,
          who: mine ? `With ${p.tutor}` : `${p.student} with ${p.tutor}`,
          was: p.was,
        },
      },
      p.later > 0 &&
        `The ${p.later === 1 ? "session" : `${p.later} sessions`} after it moved to the same day and time of the week.`,
      mine && { button: "Open Karman", href: p.url },
      !mine && p.joinUrl && `The link to join: ${p.joinUrl}`,
    ],
    foot: `Reply to this email to write to ${p.tutor}.`,
  };
};

/** What every email about one of their sessions says. */
export interface OwnNews {
  to: "student" | "parent";
  student: string;
  tutor: string;
  session: Session;
}
const ticket = (p: OwnNews) => ({
  session: {
    ...p.session,
    who: p.to === "student" ? `With ${p.tutor}` : `${p.student} with ${p.tutor}`,
  },
});
const reply = (p: OwnNews) => `Reply to this email to write to ${p.tutor}.`;

export const ownAdded = (
  p: OwnNews & {
    /** How many were set at once, a week apart. */
    weeks: number;
    /** The last one's day. */
    last: string;
    joinUrl: string | null;
    url: string;
  }
): Mail => {
  const mine = p.to === "student";
  const many = p.weeks > 1;
  return {
    subject: mine
      ? `Your session with ${p.tutor}: ${p.session.day}`
      : `${p.student} has a session with ${p.tutor}: ${p.session.day}`,
    peek: many ? `${p.session.time}, then every week.` : `${p.session.time}.`,
    picture: "lake-day",
    title: `${mine ? "Your" : `${p.student}'s`} ${many ? "sessions are" : "session is"} set`,
    body: [
      ticket(p),
      many && `It's every week, ${p.weeks} sessions in all. The last one is ${p.last}.`,
      mine && { button: "Open Karman", href: p.url },
      !mine && p.joinUrl && `The link to join: ${p.joinUrl}`,
    ],
    foot: reply(p),
  };
};

export const ownCanceled = (
  p: OwnNews & {
    /** How many of the weeks after it were canceled with it. */
    later: number;
    url: string;
  }
): Mail => {
  const mine = p.to === "student";
  return {
    subject: mine
      ? `Canceled${p.later ? " from" : ":"} ${p.session.day} with ${p.tutor}`
      : `${p.student}'s ${p.later ? "sessions are" : "session is"} canceled${p.later ? " from" : ":"} ${p.session.day}`,
    peek: p.later
      ? `${p.session.time}, and ${p.later === 1 ? "the week" : `the ${p.later} weeks`} after it.`
      : `${p.session.time}, with ${p.tutor}.`,
    picture: "river-night",
    title: `${mine ? "Your" : `${p.student}'s`} ${p.later ? "sessions are" : "session is"} canceled`,
    body: [
      ticket(p),
      p.later > 0 &&
        `The ${p.later === 1 ? "session" : `${p.later} sessions`} after it ${p.later === 1 ? "is" : "are"} canceled too.`,
      `${p.tutor} canceled ${p.later ? "them" : "it"}.`,
      mine && { button: "Open Karman", href: p.url },
    ],
    foot: reply(p),
  };
};

export const ownMissed = (p: OwnNews): Mail => {
  const mine = p.to === "student";
  return {
    subject: mine
      ? `${p.tutor} missed you on ${p.session.day}`
      : `${p.student} missed the session with ${p.tutor}`,
    peek: mine ? "You can find another time together." : `It was on ${p.session.day}.`,
    picture: "river-night",
    title: mine ? "We missed you" : `${p.student} wasn't at the session`,
    body: [
      ticket(p),
      mine
        ? `If something came up, tell ${p.tutor} and find another time together.`
        : `If you knew about it, there's nothing to do. If not, ${p.tutor} can find another time with you.`,
    ],
    foot: reply(p),
  };
};
