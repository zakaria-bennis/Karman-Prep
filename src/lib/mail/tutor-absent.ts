/* A Karman tutor didn't come to a 1:1, by Zoom's own record: the words, to the student and to a parent. Pure. */
import type { Mail } from "./mail";
import type { Session } from "./student";

export const tutorAbsent = (p: {
  to: "student" | "parent";
  student: string;
  tutor: string;
  session: Session;
  url: string;
}): Mail => {
  const mine = p.to === "student";
  return {
    subject: mine ? `${p.tutor} missed your session` : `${p.tutor} missed ${p.student}'s session`,
    peek: "We're sorry. The hour is still yours.",
    picture: "river-night",
    title: `We're sorry ${p.tutor} wasn't there`,
    body: [
      { session: { ...p.session, who: mine ? `With ${p.tutor}` : `${p.student} with ${p.tutor}` } },
      { panel: "It didn't use an hour.", kind: "win" },
      "Pick a new time when it suits you. If you'd like another tutor, reply to this email and Karman support will help.",
      { button: "Open the schedule", href: p.url },
    ],
  };
};
