/*
 * The emails about a Cohort class: a student placed in it, a day moved or called off, a new tutor. One set of words for the three who read them: the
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
  subject: `${whose(p)} on ${p.session.day} is called off`,
  peek: p.next ? `The next one is ${p.next}.` : "The next one will be on the calendar.",
  picture: "river-night",
  title: `${whose(p)} is called off`,
  body: [
    { session: { ...p.session, who: who(p) } },
    p.next
      ? `The next class is ${p.next}.`
      : "When there is a new day, it will be on the calendar.",
    { button: "Open the calendar", href: p.url },
  ],
});

export const classPlaced = (p: {
  first: string | null;
  /** The child's name, for a parent; null for the student. */
  student: string | null;
  tutor: string;
  className: string;
  /** Its first day, or the next one when it has begun; null while no day is set. */
  session: Session | null;
  /** How many class days are on the calendar. */
  days: number;
  url: string;
}): Mail => ({
  subject: p.student
    ? `${p.student} has a class with ${p.tutor}`
    : `You have a class with ${p.tutor}`,
  peek: p.session ? `${p.session.day}, ${p.session.time}.` : "The class days come next.",
  picture: "clouds-day",
  title: p.student
    ? `${p.student} is in a class now`
    : p.first
      ? `${p.first}, you're in a class now`
      : "You're in a class now",
  body: [
    `It's ${p.className}, with ${p.tutor}.`,
    p.session && { session: { ...p.session, who: `With ${p.tutor}` } },
    p.session
      ? p.days > 1 && `That is the next one. All ${p.days} are on the calendar.`
      : "The class days are being set. They will be on the calendar.",
    { button: "Open the calendar", href: p.url },
  ],
});

export const classTutor = (p: Omit<DayNews, "session" | "tutor"> & { tutor: string }): Mail => ({
  subject: `${p.tutor} teaches ${p.student ? `${p.student}'s` : "your"} class now`,
  peek: "The days and times stay the same.",
  picture: "clouds-day",
  title: `${p.tutor} teaches ${p.student ? `${p.student}'s` : "your"} class now`,
  body: [
    `${p.className} has a new tutor. The days and times stay the same.`,
    { button: "Open the calendar", href: p.url },
  ],
});

/** To the tutor who takes a class. */
export const classGiven = (p: {
  className: string;
  students: number;
  session: Session | null;
  url: string;
}): Mail => ({
  subject: `You teach ${p.className}`,
  peek: p.session ? `The next class is ${p.session.day}.` : "The class days come next.",
  picture: "clouds-day",
  title: "You have a new class",
  body: [
    `${p.className} is yours now. ${p.students === 0 ? "Nobody is in it yet." : p.students === 1 ? "One student is in it." : `${p.students} students are in it.`}`,
    p.session && { session: { ...p.session, who: p.className } },
    { button: "Open my schedule", href: p.url },
  ],
});

/** To the tutor whose class was closed, or given to someone else. */
export const classGone = (p: { className: string; closed: boolean; url: string }): Mail => ({
  subject: p.closed ? `${p.className} is closed` : `${p.className} has another tutor now`,
  peek: "Its days are off your schedule.",
  picture: "river-night",
  title: p.closed ? "This class is closed" : "Another tutor has this class now",
  body: [
    `You no longer teach ${p.className}. Its coming days are off your schedule.`,
    { button: "Open my schedule", href: p.url },
  ],
});
