/* What Karman writes to the people of a school: its students, its teachers and its admins. Pure. */
import { CONTACT, SCHOOL_PLAN } from "@/lib/marketing/offer";
import { ASK, type Mail } from "./mail";
import type { EmailRow } from "./look";

/** Whom a school's students and teachers ask, never their teacher and never us (founder, 2026-12-31). */
const IT = "For questions about your access, contact your school's IT department.";

export const schoolHomework = (p: {
  teacher: string;
  className: string;
  due: string;
  tasks: readonly EmailRow[];
  url: string;
}): Mail => ({
  subject: `New homework in ${p.className}`,
  peek: `${p.tasks.length} ${p.tasks.length === 1 ? "thing" : "things"}, due ${p.due}.`,
  picture: "river-day",
  title: `Due ${p.due}`,
  body: [
    `${p.teacher} set this for ${p.className}.`,
    { rows: p.tasks },
    { button: "Open my homework", href: p.url },
  ],
});

/** To a student, a month before their school's last day and again in its last week. */
export const schoolEnding = (p: { first: string | null; day: string; url: string }): Mail => ({
  subject: `Your school's Karman license ends ${p.day}`,
  peek: "Your scores, mistakes and progress stay in your account.",
  picture: "lake-day",
  title: `Your school's license ends ${p.day}`,
  body: [
    `${p.first ? `${p.first}, your` : "Your"} school's Karman license ends ${p.day}. You have full access through that day.`,
    `Your account then moves to the Free plan, with ${SCHOOL_PLAN.newQuestions} new practice questions. Your scores, mistakes and progress stay in your account.`,
    { button: "Open Karman", href: p.url },
  ],
  foot: IT,
});

/** To its teachers and admins, on the same two days. */
export const schoolTimeEnds = (p: {
  school: string;
  day: string;
  admin: boolean;
  url: string;
}): Mail => ({
  subject: `Your school's Karman license ends ${p.day}`,
  peek: p.admin ? "How to renew the license." : "What changes for your students on that day.",
  picture: "lake-day",
  title: `Your school's license ends ${p.day}`,
  body: [
    `The Karman license for ${p.school} ends ${p.day}. Teachers and students have full access through that day.`,
    "Student accounts then move to the Free plan. Your classes, homework and results are kept.",
    p.admin && `To renew the license, contact ${CONTACT.billing}. We will send an invoice.`,
    p.admin
      ? { button: "See Billing", href: `${p.url}/billing` }
      : { button: "Open my classes", href: p.url },
  ],
  foot: p.admin ? undefined : IT,
});

export const classHanded = (p: {
  from: string;
  className: string;
  /** Just made, so nobody is in it yet. */
  fresh: boolean;
  url: string;
}): Mail => ({
  subject: `You are now the teacher of ${p.className}`,
  peek: `${p.from} ${p.fresh ? "created this class" : "assigned this class to you"} on Karman.`,
  picture: "clouds-day",
  title: "A class has been assigned to you",
  body: [
    p.fresh
      ? `${p.from} created ${p.className} and assigned it to you. Students join it with its class code.`
      : `${p.from} assigned ${p.className} to you, with its students, homework and results.`,
    { button: "Open the class", href: p.url },
  ],
  foot: ASK,
});

export const schoolRole = (p: {
  from: string;
  school: string;
  admin: boolean;
  url: string;
}): Mail => ({
  subject: p.admin
    ? "You are now an administrator of your school"
    : "Your role at your school has changed",
  peek: p.admin
    ? "You have access to every class, the teachers and billing."
    : "Your role is now teacher.",
  picture: "clouds-day",
  title: p.admin ? "You are now an administrator" : "Your role is now teacher",
  body: [
    p.admin
      ? `${p.from} gave you the administrator role at ${p.school}. You have access to every class, the teachers and billing.`
      : `${p.from} changed your role at ${p.school} from administrator to teacher. You have access to your own classes only, and not to billing.`,
    { button: "Open my school", href: p.url },
  ],
  foot: p.admin ? ASK : IT,
});

export const schoolRemoved = (p: { from: string; school: string }): Mail => ({
  subject: "Your access to your school's Karman account has ended",
  peek: `${p.from} removed your access.`,
  picture: "clouds-day",
  title: "Your access to your school's account has ended",
  body: [
    `${p.from} removed you from ${p.school} on Karman. You no longer have access to its classes.`,
    "If you believe this is a mistake, contact your school's IT department.",
  ],
});
