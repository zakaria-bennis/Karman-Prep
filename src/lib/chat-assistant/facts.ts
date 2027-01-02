/*
 * What the after-hours assistant knows about Karman. It is gathered from the places the site itself
 * reads (offer.ts for every price, date and term; the published FAQ in site-copy.ts), so an answer
 * can never drift from the site. The few facts about how the student portal works are written here
 * from the founder's own answers. Nothing is invented: what is not here, the assistant says it
 * does not know and leaves for the tutor.
 */
import { PRO_ONE_LINE, PRO_REMEDY, PRO_REQUIREMENTS } from "@/lib/pro-guarantee/words";
import {
  CALL_MINUTES,
  COHORT_SCHOLARSHIP,
  CONTACT,
  FREE_PLAN,
  FREE_PRACTICE_TEST,
  GUARANTEE,
  INTAKE_NOTE,
  MARCH_PROGRAM,
  PLAN_RENEWAL,
  GIVEN_PRO,
  PRIVATE_INCLUDES,
  PRIVATE_PACKAGES,
  PRO_PLAN,
  PRO_TERMS,
  QUESTION_BANK,
  TUTOR_AFFILIATE_PLAN,
  TUTOR_TRIAL,
  formatPrice,
} from "@/lib/marketing/offer";
import { ROUTES } from "@/components/site/routes";
import { pairs, section } from "@/lib/marketing/site-copy";
import { endOfCentralDay, testDateOpen } from "@/lib/dates/test-day";
import { openPrograms, runningPrograms, satLabel } from "@/lib/reserve/programs";
import { nextCohortAnswer, withNextCohort } from "@/lib/marketing/next-cohort";
import { upcomingSatDates } from "@/lib/dates/upcoming-sat-dates";
import { dailyAsks } from "@/lib/question-ask/model";
import { formatTestDate } from "@/components/student-portal/settings/test-dates";
import { EXAMS_PER_WEEK } from "@/lib/exams/start-rule";

/** How the student portal works (founder's answers, November 2026). */
export const PORTAL_FACTS = [
  "Tutors answer chat twelve hours a day. Outside those hours an automated assistant answers, the chat says at what hour the tutor is back, and the tutor follows up then.",
  `A full-length practice exam can be started on any day. A student can start at most ${EXAMS_PER_WEEK} in any 7 days, counted from the time each one was started. The placement exam can always be started.`,
  "Cohort and private students take one full-length practice exam every week. They cannot start one on the day of a live class or tutoring session.",
  "A skill has five levels: Not started, Bronze, Silver, Gold, Platinum. The goal is to bring every skill to Platinum. Each skill has its own card in that metal. A skill that was tried but is not Bronze yet is In progress: Bronze takes 3 right in a row. A skill set is 8 questions and can move a skill up one level at a time. A set with fewer than 8 questions cannot raise a level. The Daily 10 lifts a skill to Silver at most. Gold and Platinum are earned in a skill set: 5 right in a row for Gold, 6 for Platinum. The first miss in the Daily 10 on a Silver, Gold or Platinum skill puts its level at risk; a miss the next time that skill comes up there moves it down one, never below Bronze, and a right answer clears the warning.",
  "The Daily 10 is ten questions a day across a student's skills. The Challenge is two hard questions a day, one Math and one Reading and Writing.",
  "Homework is assigned by the tutor: skill sets, strategy quizzes, flashcards and time trials. Late homework closes and shows as missing.",
  "The Mistake Log keeps every question a student has answered, with bookmarks and flags. A bookmarked or flagged question can be sent into a chat to ask about it.",
  "Chat is for working questions out together. Sharing answers, contact details or social accounts is not allowed.",
  "A parent can read the chat between their child and the tutor.",
  "Practice tests are not official College Board tests.",
  `How hard our practice tests are beside the SAT is not something to bring up. If someone asks, never say they are easier, harder or the same, and do not guess: say they have the digital SAT's format and timing, that Module 2 depends on how Module 1 went, and that a person can answer the rest at ${CONTACT.general}.`,
  `Where the practice questions come from, who writes them, or whether they are College Board questions is not something to answer here. Say a person can answer that at ${CONTACT.general}.`,
].join("\n");

const lines = (label: string, value: unknown) => `${label}:\n${JSON.stringify(value, null, 1)}`;

/** The next SATs College Board gives, whether or not one of our classes ends on them (after today in
 *  Central), each with its year: "Sat, Mar 6, 2027". The later ones it may still move. */
const NEXT_SATS = 3;
const nextSats = (now: Date) => upcomingSatDates([], now).slice(0, NEXT_SATS).map(formatTestDate);

/** What the AI tutor does, said only while every student has it. */
export const TUTOR_FACT = `Once a student has answered a question, they can ask Karman's AI tutor about it under the explanation: ${dailyAsks("pro")} questions a day on Pro, the cohort and private tutoring, and ${dailyAsks("free")} a day on Free or with an account from a school or a tutor's code. It is automated, not a person, and it is never there during an exam.`;

/** One cohort's own dates: the rest of MARCH_PROGRAM is what every cohort shares. */
const DATED = new Set([
  "id",
  "name",
  "shortName",
  "startDate",
  "startLabel",
  "startShort",
  "satDate",
  "enrollmentClosesLabel",
]);

/** What every cohort shares (the price, the classes, what it includes), without any one cohort's
 *  dates. */
export const COHORT_TERMS = Object.fromEntries(
  Object.entries(MARCH_PROGRAM).filter(([key]) => !DATED.has(key))
);

/** "March 1" with its year when the words lack it: "the week of March 1, 2027". */
const withYear = (words: string, day: string) =>
  words.includes(day.slice(0, 4)) ? words : `${words}, ${day.slice(0, 4)}`;

/** The cohorts the assistant may name (src/lib/dates/test-day.ts): a cohort whose SAT is today or
 *  behind is never handed over, and one whose registration has closed is marked closed, so it is
 *  never offered. Each date carries its year. */
export function cohortsFor(now: Date) {
  return runningPrograms()
    .filter((p) => testDateOpen(p.satDate, now))
    .map((p) => ({
      endsOnSat: formatTestDate(p.satDate),
      starts: withYear(p.starts, p.startDate),
      registration:
        now.getTime() < endOfCentralDay(p.closeDay).getTime()
          ? `open through ${withYear(satLabel(p.closeDay), p.closeDay)}, midnight Central`
          : "closed",
    }));
}

/** Everything the assistant may answer from, as one text. */
export function karmanFacts(now = new Date(), tutorOn = false): string {
  const faq = section(71);
  const nextCohort = nextCohortAnswer(openPrograms(now), { closes: true });
  const answered = ["money", "promise", "classes", "start"]
    .flatMap((group) => withNextCohort(pairs(faq[group]), nextCohort))
    .map(([q, a]) => `Q: ${q}\nA: ${a}`)
    .join("\n\n");
  return [
    "HOW THE PORTAL WORKS\n" + PORTAL_FACTS + (tutorOn ? `\n${TUTOR_FACT}` : ""),
    "QUESTIONS PARENTS ASK, WITH KARMAN'S OWN ANSWERS\n" + answered,
    "THE OFFER, AS DATA (prices are in US dollars)",
    lines("Cohort program (every cohort)", COHORT_TERMS),
    lines("Cohorts", cohortsFor(now)),
    lines("The next SAT dates, for anyone", nextSats(now)),
    lines("Private tutoring packages", PRIVATE_PACKAGES),
    lines("Private tutoring includes", PRIVATE_INCLUDES),
    lines("Free plan", FREE_PLAN),
    `The plan for independent tutors is ${formatPrice(TUTOR_AFFILIATE_PLAN.monthly)} a month for up to ${TUTOR_AFFILIATE_PLAN.maxStudents} students at a time. A new tutor's first ${TUTOR_TRIAL.days} days are free. It is on karmanprep.com${ROUTES.tutors}.`,
    `A school license or a tutor's code gives each student ${GIVEN_PRO.name}: every question and all ${QUESTION_BANK.proTests} full-length exams. From a school: ${GIVEN_PRO.without.school} From a tutor's code: the parent portal is included. ${GIVEN_PRO.without.tutor} A student on a tutor's code is not offered another plan inside their account.`,
    lines("Pro plan", PRO_PLAN),
    `Ways to pay for ${PRO_PLAN.name}: ${PRO_TERMS.map((t) => `${formatPrice(t.price)} ${t.term === "month" ? "a month" : t.renews ? `every ${t.months} months` : `for ${t.months} months, one payment that does not renew`}`).join("; ")}.`,
    `Plan renewal: the monthly and 3-month plans renew until cancelled. ${PLAN_RENEWAL}`,
    lines("Free practice test", FREE_PRACTICE_TEST),
    lines("Question bank", QUESTION_BANK),
    lines("Score guarantee", GUARANTEE),
    `Pro guarantee: ${PRO_ONE_LINE} What the student does: ${PRO_REQUIREMENTS.join(" ")} ${PRO_REMEDY} The Free plan, and Pro from a school or a tutor's code, have no guarantee.`,
    `Who the program takes: ${INTAKE_NOTE}`,
    lines("Cohort scholarship", COHORT_SCHOLARSHIP),
    `A first call with Karman is ${CALL_MINUTES} minutes and free.`,
    lines("Contact", CONTACT),
  ].join("\n\n");
}
