/* What Karman writes to the people of a school: its students, its teachers and its admins. Pure. */
import { FREE_PLAN } from "@/lib/marketing/offer";
import { ASK, type Mail } from "./mail";
import type { EmailRow } from "./look";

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
export const schoolEnding = (p: {
  first: string | null;
  day: string;
  /** Free's questions start over for them that day: once a student, for good (free_questions_from). */
  fresh: boolean;
  url: string;
}): Mail => ({
  subject: `Your school's Pro ends ${p.day}`,
  peek: "What you have done stays yours.",
  picture: "lake-day",
  title: `Your school's time ends ${p.day}`,
  body: [
    `${p.first ? `${p.first}, your` : "Your"} school's time with Karman ends ${p.day}. Until then, nothing changes.`,
    `After that you're on the Free plan${p.fresh ? `, with ${FREE_PLAN.questionLimit} new questions` : ""}. Your scores, mistakes and progress stay.`,
    { button: "Open Karman", href: p.url },
  ],
  foot: "Questions? Your teacher can help.",
});

/** To its teachers and admins, on the same two days. */
export const schoolTimeEnds = (p: {
  school: string;
  day: string;
  admin: boolean;
  url: string;
}): Mail => ({
  subject: `Your school's time with Karman ends ${p.day}`,
  peek: p.admin ? "Reply to keep it going." : "What changes for your students that day.",
  picture: "lake-day",
  title: `Your school's time ends ${p.day}`,
  body: [
    `${p.school}'s time with Karman ends ${p.day}. Until then, nothing changes.`,
    "After that, your students move to the Free plan. Your classes stay.",
    p.admin
      ? "To keep going, reply to this email and we'll send an invoice."
      : "Your school's admin can keep it going.",
    p.admin
      ? { button: "See Billing", href: `${p.url}/billing` }
      : { button: "Open my classes", href: p.url },
  ],
  foot: ASK,
});

export const classHanded = (p: {
  from: string;
  className: string;
  /** Just made, so nobody is in it yet. */
  fresh: boolean;
  url: string;
}): Mail => ({
  subject: `${p.className} is your class now`,
  peek: `${p.from} ${p.fresh ? "made it for you" : "gave it to you"} on Karman.`,
  picture: "clouds-day",
  title: "You have a new class",
  body: [
    p.fresh
      ? `${p.from} made ${p.className} for you. Your students join it with its class code.`
      : `${p.from} gave you ${p.className}, with everything in it.`,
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
  subject: p.admin ? "You are an admin of your school now" : "Your role at your school changed",
  peek: p.admin ? "You can see every class and teacher." : "You are a teacher there now.",
  picture: "clouds-day",
  title: p.admin ? "You are an admin now" : "You are a teacher now",
  body: [
    p.admin
      ? `${p.from} made you an admin of ${p.school}. You can see every class, add teachers and give them classes.`
      : `${p.from} changed your role at ${p.school} from admin to teacher. You see your own classes.`,
    { button: "Open my school", href: p.url },
  ],
  foot: ASK,
});

export const schoolRemoved = (p: { from: string; school: string }): Mail => ({
  subject: "You are no longer on your school's Karman account",
  peek: `${p.from} took you off it.`,
  picture: "clouds-day",
  title: "You are off the school's account",
  body: [
    `${p.from} took you off ${p.school} on Karman. You can't open its classes anymore.`,
    `If that is a mistake, ask an admin at ${p.school} to add you again.`,
  ],
  foot: ASK,
});
