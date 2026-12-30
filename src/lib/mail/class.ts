/*
 * The emails about a Cohort class: a day moved or called off. One set of words for the three who read them: the
 * student, a parent (`student` is their child's name) and the tutor who teaches it. Pure.
 */
import type { Mail } from "./mail";
import type { Session } from "./student";

interface DayNews {
  /** The child's name, for a parent; null for the student and the tutor. */
  student: string | null;
  /** Who teaches it; null for the tutor, who reads the class's name instead. */
  tutor: string | null;
  className: string;
  session: Session;
  url: string;
}

const whose = (p: DayNews) =>
  p.student ? `${p.student}'s class` : p.tutor ? "Your class" : p.className;
const who = (p: DayNews) => (p.tutor ? `With ${p.tutor}` : p.className);

export const classMoved = (p: DayNews & { was: string }): Mail => ({
  subject: `${whose(p)} moved to ${p.session.day}`,
  peek: p.session.time,
  picture: "lake-day",
  title: `${whose(p)} has a new time`,
  body: [
    { session: { ...p.session, who: who(p), was: p.was } },
    "It has moved on the calendar too. The other classes stay as they were.",
    { button: "Open the calendar", href: p.url },
  ],
});

export const classOff = (p: DayNews & { next: string | null }): Mail => ({
  subject: `No class on ${p.session.day}`,
  peek: p.next ? `The next one is ${p.next}.` : "The next one will be on the calendar.",
  picture: "river-night",
  title: `${whose(p)} is called off that day`,
  body: [
    { session: { ...p.session, who: who(p) } },
    p.next
      ? `The next class is ${p.next}.`
      : "When there is a new day, it will be on the calendar.",
    { button: "Open the calendar", href: p.url },
  ],
});
