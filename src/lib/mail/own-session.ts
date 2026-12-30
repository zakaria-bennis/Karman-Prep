/* An outside tutor moved a session of their own: the words, to the student and to the parents. Pure. */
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
      mine && { button: "Open my schedule", href: p.url },
      !mine && p.joinUrl && `The link to join: ${p.joinUrl}`,
    ],
    foot: `Reply to this email to write to ${p.tutor}.`,
  };
};
