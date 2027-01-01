/*
 * What people hear when who they work with changes: a Private student gets a tutor, a tutor loses a student, a tutor or
 * a school takes a student off their list, a chat is paused, an account is deleted. `student` is the child's name for a
 * parent, null for the student. Pure.
 */
import { FREE_PLAN } from "@/lib/marketing/offer";
import { ASK, type Mail } from "./mail";

export const tutorGiven = (p: {
  student: string | null;
  tutor: string;
  /** The tutor before, when this one takes over. */
  was: string | null;
  url: string;
}): Mail => ({
  subject: `${p.student ? `${p.student}'s` : "Your"} ${p.was ? "new " : ""}tutor is ${p.tutor}`,
  peek: "You can book a session now.",
  picture: "lake-day",
  title: `Meet ${p.tutor}`,
  body: [
    p.was
      ? `${p.tutor} has taken over from ${p.was}. ${p.student ? "Your student's" : "Your"} progress and tutoring hours stay the same.`
      : `${p.tutor} teaches ${p.student ?? "you"} one to one.`,
    { button: "Book a session", href: p.url },
  ],
  foot: ASK,
});

/** To the tutor they had. */
export const studentLeft = (p: {
  student: string;
  /** Their class; null for a Private student, who has a new tutor. */
  className: string | null;
  url: string;
}): Mail => ({
  subject: p.className
    ? `${p.student} is no longer in ${p.className}`
    : `${p.student} has a new tutor`,
  peek: `${p.student} is off your list.`,
  picture: "river-day",
  title: p.className ? `${p.student} left your class` : `${p.student} has a new tutor`,
  body: [
    p.className
      ? `${p.student} is no longer in ${p.className}. The class goes on as before.`
      : `Another Karman tutor teaches ${p.student} now, so they are off your list.`,
    { button: "Open my students", href: p.url },
  ],
  foot: ASK,
});

/** To a parent whose request a student said no to. `student`: as the parent knows them. */
export const requestDeclined = (p: { student: string | null; url: string }): Mail => ({
  subject: `${p.student ?? "Your student"} declined your request`,
  peek: "You aren't connected on Karman.",
  picture: "river-day",
  title: `${p.student ?? "Your student"} declined your request`,
  body: [
    `You asked to connect with ${p.student ?? "your student"} on Karman, and they said no. You can't see their practice.`,
    "If that was a mistake, talk to them and send a new request from Account.",
    { button: "Open Account", href: p.url },
  ],
  foot: ASK,
});

/** To a parent whose own link was answered with no. Whoever opened it answered: a brother or sister may have. */
export const linkDeclined = (p: { student: string; url: string }): Mail => ({
  subject: `Your link for ${p.student} was declined`,
  peek: "That link no longer works.",
  picture: "river-day",
  title: `Your link for ${p.student} was declined`,
  body: [
    `Someone opened the link you made for ${p.student} on Karman and said no. You aren't connected by it, and the link no longer works.`,
    `If it wasn't ${p.student} who opened it, or it was a mistake, send ${p.student} a new link from Account.`,
    { button: "Open Account", href: p.url },
  ],
  foot: ASK,
});

/** An outside tutor or a school took them off its list, and they have no plan of their own. */
export const seatEnded = (p: {
  by: string;
  school: boolean;
  /** The school closed the class: nobody was taken off by mistake. */
  closed?: boolean;
  url: string;
}): Mail => ({
  subject: `${p.by} has removed you from ${p.school ? "their class" : "their student list"}`,
  peek: "Your Pro membership has ended. All your progress is saved.",
  picture: "river-night",
  title: "Your Pro membership has ended",
  body: [
    // the founder's own sentences (2026-12-31)
    `${p.by} has removed you from ${p.school ? "their class" : "their student list"}. As a result, you have lost access to your Pro membership. All your progress is still saved under the same account.`,
    `Your account is now on the ${FREE_PLAN.name} plan, with ${FREE_PLAN.questionLimit} practice questions in total and one full-length practice test.`,
    p.closed
      ? "For questions about your access, contact your school's IT department."
      : p.school
        ? "If you believe this is a mistake, contact your school's IT department."
        : `If you believe this is a mistake, ask ${p.by} for a new code and join again. Your Pro membership is then restored.`,
    { button: "Open Karman", href: p.url },
  ],
  foot: p.school ? undefined : ASK,
});

export const chatPaused = (p: { student: string; url: string }): Mail => ({
  subject: `${p.student}'s chat is paused`,
  peek: "It stays quiet until you look at it.",
  picture: "river-night",
  title: `${p.student}'s chat is paused`,
  body: [
    `A message ${p.student} wrote broke the chat rules. They can still write to you, and to nobody else.`,
    "Read what happened, then end the pause when you're ready.",
    { button: `Open ${p.student}'s chat`, href: p.url },
  ],
});

/** To a parent who pays. */
export const accountDeletedPayer = (p: { student: string; stillOpen: boolean }): Mail => ({
  subject: `${p.student}'s Karman account was deleted`,
  peek: p.stillOpen ? "Their plan is still open." : "No plan will renew.",
  picture: "river-night",
  title: `${p.student}'s account was deleted`,
  body: [
    `${p.student} can no longer sign in to Karman.`,
    p.stillOpen
      ? "The plan you paid for is still open. Reply to this email, and we'll settle it with you."
      : "No plan of theirs will renew.",
    "If this was a mistake, reply to this email soon.",
  ],
  foot: ASK,
});

export const accountDeletedTutor = (p: { student: string; url: string }): Mail => ({
  subject: `${p.student} deleted their Karman account`,
  peek: "They can no longer sign in or join a session.",
  picture: "river-night",
  title: `${p.student} deleted their account`,
  body: [
    `${p.student} can no longer sign in, write to you or join a session.`,
    "If you still have a session booked with them, reply to this email and we'll sort it out.",
    { button: "Open my students", href: p.url },
  ],
  foot: ASK,
});
