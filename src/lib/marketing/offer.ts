// ============================================================
// Karman offer — the single source of truth for everything the
// marketing site says about programs, prices, dates, stats and
// the guarantee. Change a number here, never inside a component.
//
// The plan ladder (founder, 2026-11-08) is explained in
// docs/business/plan-ladder-2026-11-08.md, the reasoning in
// docs/business-plan.md. Values the founder still has to confirm
// are marked `CONFIRM:`. Server-side access rules for each plan
// live in src/lib/plans/, which reads its prices from here.
// ============================================================

import { STATIC_SAT_DATES } from "@/lib/sat-dates-static";
import { SKILLS72 } from "@/lib/skills/ids72";

export const FOUNDER = {
  name: "Zakaria Bennis",
  firstName: "Zakaria",
  credential: "99th percentile SAT",
  studentsTutored: "1,200+",
} as const;

/**
 * Karman's 1:1 tutoring track record (Zakaria's students). These came
 * from 1:1 tutoring, not the cohort program, so always show
 * `TRACK_RECORD.sourceLabel` next to them.
 */
export const TRACK_RECORD = {
  sourceLabel: "Karman 1:1 tutoring, median 16 weeks",
  /** The founder's figure (2026-11-09). */
  averageGain: 280,
  reachedTargetPct: 94,
  medianWeeksToGoal: 16,
  /** How many of his students gain 300 points or more (the founder's figure, 2026-11-28). */
  gain300: "1 in 3",
  rating: "4.9/5",
  studentsTutored: FOUNDER.studentsTutored,
} as const;

export const QUESTION_BANK = {
  /**
   * Original questions the site may claim. Founder target (2026-10-20):
   * 10,000+. 2,588 were live on 2026-10-19. The release preflight
   * (scripts/build/check-release-env.mjs, see docs/launch-checklist.md)
   * must refuse to publish while the live count is below this claim.
   */
  verifiedCount: "10,000+",
  /** The number the claim above must be checked against. */
  claimedMinimum: 10000,
  /** Where the bank is headed — only say "growing to", never "has". */
  targetCount: "10,000+",
  /** How many skills the portal teaches, from the list itself. Every page that names a skill count reads
   *  it here (founder, 2026-11-29). */
  skills: SKILLS72.length,
  difficultyLevels: 7,
  /** What each self-study plan holds (founder, 2026-11-13): Free draws from a fixed set of 5,000 at levels 1
   *  to 6 (quiz_questions.practice_plan, marked 2026-11-22, never an exam question); Pro has every practice
   *  question. Counted in production on 2026-11-22 by the Exams stream: 5,000 in the set and 2,467 more
   *  live practice questions (the 2,940 held for the 20 exams are in neither). Counted again on
   *  2026-11-29 (live, publish-ready, original, pool 'practice'): 4,897 of the 5,000 are live; 6,711 at
   *  levels 1 to 6 and 609 at level 7, so Pro has 2,423 more than the live set. Generated questions are
   *  hidden by the admin switch. The site rounds down. The plan gate reads the set (usesPracticeSet in
   *  src/lib/plans) and never serves level 7 to it (servedMaxDifficulty). */
  practiceCount: 5000,
  proExtraCount: 2400,
  /** Full-length exams in Pro (founder, 2026-11-13, again 2026-11-29; students of a school or a tutor too,
   *  2026-12-22): the first 20 in exam order, the placement exam outside the count. Enforced where a sitting starts (src/lib/plans/catalog.ts
   *  fullLengthTestLimit, src/lib/exams/plan-exams.ts). */
  proTests: 20,
} as const;

export type ProgramInclusion = { title: string; detail: string };

export const MARCH_PROGRAM = {
  id: "cohort-march-2027",
  /** Plan id in Stripe, the subscriptions table and src/lib/plans. */
  planId: "cohort",
  name: "The January cohort",
  shortName: "January cohort",
  /** The plan's name on the price list. */
  planName: "9-week Cohort",
  startDate: "2027-01-04",
  /** No fixed first-class day (founder, 2026-11-08): name the week, never a weekday. */
  startLabel: "the week of January 4, 2027",
  startShort: "January 4",
  /** The official SAT the cohort ends on, as College Board lists it (src/lib/sat-dates-static.ts). */
  satDate: "2027-03-06",
  weeks: 9,
  classesPerWeek: 2,
  classMinutes: 60,
  totalClasses: 18,
  /** One every week, taken between that week's classes (founder, 2026-11-11; it was five). */
  fullLengthTests: 9,
  /** Each cohort is grouped by starting score, so a class works on the same level. */
  scoreBands: ["1000 to 1200", "1200 to 1400", "1400 to 1600"],
  /** Registration closes one week before the first class (founder, 2026-11-11). */
  enrollmentClosesLabel: "December 28, 2026",
  /** At most six students in a cohort, every seat paid. */
  paidSeats: 6,
  /** Founder, 2026-11-08: one price for every cohort. */
  price: 995,
  /** The deposit is part of the price, not extra: $95 + 3 x $300 = $995.
   *  (The old $100 deposit plus 3 x $345 made $1,135.) The three payments are two weeks apart,
   *  the first on the first class day (founder, 2026-11-28: every two weeks, not monthly). */
  depositAmount: 95,
  installments: { count: 3, amount: 300, everyWeeks: 2 },
  includes: [
    {
      title: "Two live classes a week",
      detail:
        "18 classes of 60 minutes in a group of up to six, taught by a Karman tutor. Each cohort is one score band: 1000 to 1200, 1200 to 1400, or 1400 to 1600.",
    },
    {
      title: "Nine full-length practice tests",
      detail:
        "One every week, taken between that week's classes. The class then goes over what the group missed.",
    },
    {
      title: "Weekly workshops, on top of the classes",
      detail:
        "Optional live sessions on test mechanics (pacing, Desmos, how the adaptive second module works) and the skills students miss most. Your student picks the ones they need.",
    },
    {
      title: "Daily 10",
      detail:
        "Ten questions a day, picked from your weakest skills. A skill you miss comes back with a new question until it sticks.",
    },
    {
      title: "Everything in Pro",
      detail: `10,000+ original practice questions across all ${QUESTION_BANK.skills} SAT skills, the hard mastery questions included.`,
    },
    {
      title: "Your cohort, between classes",
      detail: "A group chat for your cohort. Questions are answered by a Karman tutor every day.",
    },
    {
      title: "A daily report for parents",
      detail: "The work done and the predicted score.",
    },
  ] satisfies ProgramInclusion[],
} as const;

/** The first Monday of the class that ends on this SAT: nine weeks of classes, the SAT on the Saturday of the
 *  ninth. January 4 to March 6, March 1 to May 1, April 5 to June 5. */
const DAYS_TO_SAT = MARCH_PROGRAM.weeks * 7 - 2;
const dayBefore = (day: string, n: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) - n * 864e5).toISOString().slice(0, 10);
// prettier-ignore
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "2027-03-01" in words: "March 1". Written out here because every website page does this as it starts, and the
 *  browser's own date tool held a slow phone for 57 ms on its first use (2027-01-02). */
const longDay = (day: string) =>
  `${MONTHS[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8, 10))}`;

/** The class that ends on an official SAT: "cohort-june-2027". */
function classFor(satDate: string) {
  const startDate = dayBefore(satDate, DAYS_TO_SAT);
  const year = startDate.slice(0, 4);
  const startShort = longDay(startDate);
  return {
    id: `cohort-${longDay(satDate).split(" ")[0].toLowerCase()}-${satDate.slice(0, 4)}`,
    startDate,
    startLabel: `the week of ${startShort}${year === "2027" ? "" : `, ${year}`}`,
    startShort,
    satDate,
    enrollmentClosesLabel: longDay(dayBefore(startDate, 7)),
  };
}

/**
 * Every later cohort, one for each official SAT College Board has published (src/lib/sat-dates-static.ts, the one
 * list, with its source). They go on sale by themselves, the next three at a time (openPrograms in
 * src/lib/reserve/programs.ts); a new date in that list is a new class (founder, 2026-12-30: "It should
 * continually add more classes based on the official SATs being administered"). Named by the week they start,
 * never a weekday (founder, 2026-11-08). Registration closes one week before the first class (founder, 2026-11-11).
 */
export const NEXT_PROGRAMS = STATIC_SAT_DATES.map((d) => d.test_date)
  .filter((d) => d > MARCH_PROGRAM.satDate)
  .map(classFor);

/** Cohorts that will not run, so no page offers them and no seat in them is sold. Founder, 2026-12-27:
 *  the class of January 4 does not run; the first is the week of March 1. Its dates stay above for the
 *  records that name it. */
export const NOT_RUNNING: readonly string[] = [MARCH_PROGRAM.id];

/** The first cohort that runs: the dates for a family that has not settled on one. */
export const FIRST_COHORT = NEXT_PROGRAMS[0];

/** When a Cohort seat opens everything in Pro. Held with the deposit, this many days before the first class
 *  (founder, 2026-12-28: "Two weeks before class"). */
export const DEPOSIT_OPENS = {
  daysBefore: 14,
  before: "two weeks before the first class",
} as const;
/** Paid in full, the same day of the month this many months before (founder, 2026-12-30: "A month before
 *  class"), or at once when that day has come. */
export const FULL_OPENS = {
  monthsBefore: 1,
  before: "one month before the first class",
} as const;
/** Said after either: a seat paid for later than its day opens at once. */
export const OPENS_NOW = "or right away if that day has passed";

/** The free strategy call before private tutoring, and the fit call before a program seat. */
export const CALL_MINUTES = 20;

/** Founder, 2026-11-08. Both packages carry the guarantee (see GUARANTEE.private). */
export const PRIVATE_PACKAGES = [
  { id: "private-10", name: "Private 10", hours: 10, price: 1495 },
  { id: "private-20", name: "Private 20", hours: 20, price: 2495 },
] as const;

/** "$149.50" for Private 10: the package price over its hours, cents only when there are some. */
export function pricePerHour(pkg: { price: number; hours: number }): string {
  const perHour = pkg.price / pkg.hours;
  return Number.isInteger(perHour)
    ? formatPrice(perHour)
    : `$${perHour.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const PRIVATE_INCLUDES: ProgramInclusion[] = [
  {
    title: "Weekly 60-minute sessions with a Karman tutor",
    detail:
      "Each session goes through every mistake on your latest full-length, or targets the skill holding you back.",
  },
  {
    title: "Scheduled around your week",
    detail: "Start whenever you're ready, at times that fit your student's week.",
  },
  {
    title: "Everything in Pro",
    detail:
      "Practice tests, Daily 10 and 10,000+ original questions, the mastery questions included.",
  },
  {
    title: "The weekly live session",
    detail: "Test mechanics and skill workshops, with everyone in the program.",
  },
  {
    title: "An update to parents after every session",
    detail: "What you worked on, what improved and what comes next.",
  },
];

/** Every plan id, the same everywhere: the site, Stripe lookup keys, the
 *  subscriptions table and src/lib/plans (founder, 2026-11-08). */
export const PLAN_IDS = [
  "free",
  "practice",
  "pro",
  "cohort",
  "private-10",
  "private-20",
  "school",
  "tutor-affiliate",
] as const;
export type PlanId = (typeof PLAN_IDS)[number];

/** Free: 50 questions in total (founder, 2026-12-21: 50, not 100, so the study plan stops partway
 *  and the trial is offered), plus one free full-length test. No guarantee. */
const FREE_QUESTIONS = 50;
export const FREE_PLAN = {
  id: "free",
  name: "Free",
  price: 0,
  questionLimit: FREE_QUESTIONS,
  fullLengthTests: 1,
  includes: [`${FREE_QUESTIONS} practice questions in total`, "One full-length practice test"],
} as const;

/** Pro as a school or a tutor's code gives it (founder, 2026-12-22: "Pro without the extras", in place of
 *  the old Practice plan): every question and all 20 exams. The live workshops and the guarantee stay with a
 *  family's own Pro. A tutor's code brings the parent portal too (founder, 2026-12-31); a school does not. It has no price of its own. Its id is still "practice": that is
 *  what `plan_grants` stores and its check constraint allows, so no stored row had to change. */
export const GIVEN_PRO = {
  id: "practice",
  name: "Pro",
  /** What each leaves out, said wherever it is described. */
  without: {
    school:
      "Live workshops, the parent portal and the score guarantee come with a family's own Pro plan.",
    tutor: "Live workshops and the score guarantee are not included.",
  },
} as const;

/** Every question, the hard mastery pool included. Carries the Pro
 *  guarantee (PRO_GUARANTEE below). The one self-study plan families buy. Prices set 2026-12-20
 *  (founder's go-ahead on the market comparison): at or under OnePrep Pro on every term, a third
 *  under Acely. */
export const PRO_PLAN = {
  id: "pro",
  name: "Pro",
  monthly: 99,
  /** One payment every three months. */
  threeMonths: 199,
  /** One payment for twelve months. It does not renew (PRO_TERMS.year). */
  year: 399,
  pool: "mastery",
  explanations: "video",
} as const;

/** The three ways to pay for Pro, in the order the plan picker lists them: shortest at the left,
 *  longest at the right (founder, 2026-12-22). The 3-month term is the
 *  one chosen for the family until they pick another. `months` is the time one payment covers.
 *  The year is paid once and ends by itself: nobody needs a second year of SAT prep. */
export const PRO_TERMS = [
  { term: "month", months: 1, price: PRO_PLAN.monthly, renews: true },
  { term: "quarter", months: 3, price: PRO_PLAN.threeMonths, renews: true },
  { term: "year", months: 12, price: PRO_PLAN.year, renews: false },
] as const;
export type ProTerm = (typeof PRO_TERMS)[number]["term"];
export const PRO_DEFAULT_TERM: ProTerm = "quarter";

/** Pro's free trial (founder, 2026-12-20): three days of everything, then the chosen term's price.
 *  The selling pages never mention a card either way; the payment page states the amount and the
 *  day it is charged. */
export const PRO_TRIAL = { days: 3 } as const;
/** The tutor plan's free start (founder, 2026-12-28): a new tutor's first 14 days, their students on Pro. */
export const TUTOR_TRIAL = { days: 14 } as const;
/** One free trial per card (founder, 2026-12-28; billing/one-trial.ts). Said before the button wherever a
 *  plan with a trial is paid for, and in the terms. */
export const ONE_TRIAL_RULE =
  "Each card or payment account gets one free trial of this plan. If yours already had one, your first payment is today.";

/** What this many months of Pro cost paid by the month: the price crossed out beside a longer term
 *  (founder, 2026-12-28). It is a price Karman charges. */
export const proByTheMonth = (months: number): number => PRO_PLAN.monthly * months;

/** Monthly and 3-month plans renew until cancelled; cancelling stops the next payment and the plan
 *  runs to the end of the time paid for. The 12-month plan is one payment and never renews. The site says it in three words (founder, 2026-11-09). */
export const PLAN_RENEWAL = "Cancel any time.";

/** School licenses: every student gets Pro (GIVEN_PRO) on an account of their own. */
export const SCHOOL_PLAN = {
  id: "school",
  name: "Schools",
  pricePerStudentPerYear: 8,
  /** New questions on Free for each student, each time their school's time ends (founder, 2026-12-31: "50 each time"). Change it
   *  here and every limit and sentence follows. */
  newQuestions: FREE_QUESTIONS,
  studentPlan: "practice",
  includes: [
    "Pro for every student, on an account of their own",
    "Every question, with written explanations",
    "The Daily 10 and 20 full-length practice tests",
    "A school view of every student's progress",
  ],
} as const;

/** For independent tutors. Shown only on /for-tutors, never with the
 *  family plans (founder, 2026-11-09). maxStudents counts students at the same time. */
export const TUTOR_AFFILIATE_PLAN = {
  id: "tutor-affiliate",
  name: "Tutor affiliate",
  monthly: 199,
  /** Students who redeem the tutor's code get this plan free while the tutor pays. */
  studentPlan: "practice",
  maxStudents: 40,
  summary:
    "Know what to teach each student next, go over what they missed, and send their parents an update. New tutors get 14 days free, then $199 a month for up to 40 students.",
  includes: [
    "One code for up to 40 students at a time",
    "Pro for each student, free while your subscription is active",
    "The parent portal for each student's family",
    "What to teach each student next, and why they miss it",
    "Their missed questions, ready to go over together",
    "Homework and full-length tests, set in one press",
    "The update to their parents, drafted for you to send",
    "Manage your roster and remove a student",
  ],
} as const;

/** The free practice test (founder, 2026-11-09): no live proctored sitting. A family takes a
 *  full-length practice test on Karman whenever they like, then can book a results call. */
export const FREE_PRACTICE_TEST = {
  id: "practice-test-self-paced",
  name: "Free practice test",
  questionCount: 98,
  durationLabel: "About 2 hours 14 minutes",
  /** The optional results call after the test. */
  callMinutes: 20,
  format: "A full-length practice SAT: two Reading and Writing modules and two Math modules.",
  delivery: "On Karman, any time.",
  includes: [
    "A score report",
    "A domain-by-domain breakdown",
    "An optional 20-minute results call with a Karman tutor",
  ],
} as const;

/**
 * The guarantee (see docs/business/guarantee.md). The Cohort, Private 10 and Private 20 carry it.
 * Pro has its own, smaller one: PRO_GUARANTEE below.
 *
 * - The rules (who is covered, what the student does, what comes back, how to claim) are the founder's
 *   of 2026-11-08, reviewed by a lawyer (founder, 2026-11-09).
 * - The targets are tiered by starting score and by how the student is taught (founder, 2026-11-09, the
 *   same day, replacing "+100, or +50 from 1400"). Private 20 carries the full numbers; the cohort and
 *   Private 10 carry the smaller ones, because one tutor is shared or the hours are few. From
 *   `noGuaranteeFrom` there is no guarantee, and the family is told before paying. The lawyer has not yet
 *   re-read the targets.
 */
/** Shared by the cohort's and private tutoring's requirements below. */
const PRACTICE_PCT = 90;
const PRIVATE_SAT_WITHIN_DAYS = 30;

export const GUARANTEE = {
  /** From this starting score there is no points target. The promise is that the score rises; if it does
   *  not, the student gets `highStartProMonths` months of Pro free (founder, 2026-11-11; cohort and private).
   *  One month since 2027-01-01, in place of three (founder). Written with monthsInWords (number-words.ts). */
  noGuaranteeFrom: 1460,
  highStartProMonths: 1,
  /** Starting score up to `upTo`: points promised on each track. */
  bands: [
    { upTo: 1200, private: 200, cohort: 160 },
    { upTo: 1300, private: 160, cohort: 120 },
    { upTo: 1400, private: 120, cohort: 80 },
    { upTo: 1450, private: 60, cohort: 40 },
  ],
  /** Which track each plan is on. */
  trackOf: { cohort: "cohort", "private-10": "cohort", "private-20": "private" },
  /** A 1600 always counts as reaching the target. */
  topScore: 1600,
  /** Plans that carry it. */
  planIds: ["cohort", "private-10", "private-20"],
  /** Live classes the student must attend, out of MARCH_PROGRAM.totalClasses. */
  /** 16 since 2026-11-13 (founder); it was 15. */
  minClassesAttended: 16,
  /** Share of the assigned weekly practice that must be done. */
  practicePct: PRACTICE_PCT,
  /** The SAT must be taken within this many days of the last class. */
  /** A cohort student takes the SAT their cohort ends on (founder, 2026-11-11), and may make up one test a
   *  week late and one missed class at a workshop. One of each, no more. All nine tests are needed: a week with no
   *  test that was never made up ends the guarantee (founder, 2026-12-31: "Yes, it ends"). */
  lateTestsAllowed: 1,
  classMakeUpsAllowed: 1,
  /** How recent an SAT score must be to serve as the baseline. A PSAT never counts (founder, 2026-11-13). */
  baselineMonths: 6,
  /** Days after scores come out to send the claim. */
  /** Days after sitting the SAT to send the score (founder, 2026-11-11; it was 30 days after scores came out). */
  claimDays: 60,
  baseline:
    "an official SAT score from the last 6 months, or, for a student with no SAT score yet, Karman's placement exam, a full-length practice SAT taken in the portal",
  /** What we check before a claim is paid (founder agreed the premise of all seven, 2026-11-13). */
  proof: [
    "Both scores come from the official College Board score report, downloaded as a PDF from the student's own College Board account. Screenshots, PSAT scores, Bluebook practice scores and scores from other companies don't count.",
    "The starting score is set before the first class and stays put. It is an SAT taken before enrolling, or our placement exam.",
    "We may ask the student to open their College Board account on a short video call, so we can see the score there.",
    "Every score report is checked for edits.",
    "The name on each report matches the enrolled student, and the final score is from the SAT the program ends on.",
    "Refunds go back to the original payment method, once per student.",
    "The guarantee doesn't cover a test missed on purpose. If the SAT score is far below the student's Karman practice tests, we talk with the family first, and the remedy is the next cohort free.",
  ],
  /** What the family gets, by SAT result. The family chooses money or a seat. */
  outcomes: [
    {
      result: "The target or more, or a 1600",
      remedy: "Nothing back. The student got the score we guaranteed.",
    },
    {
      result: "Half the target or more",
      remedy: "Half the price back, or the next cohort free. You choose.",
    },
    {
      result: "Under half the target",
      remedy: "The full price back, or the next cohort free. You choose.",
    },
  ],
  requirements: [
    "Attend at least 16 of the 18 live classes. Every class counts, starting with the first.",
    "Take all nine full-length practice tests, each in one timed sitting, in the week it's assigned.",
    "Complete at least 90% of the assigned weekly practice.",
    "Take the SAT the cohort ends on.",
  ],
  eligibility: [
    "A student's first Karman program, once per student.",
    "Paid in full, or every installment paid on time.",
  ],
  claimEmail: "guarantee@karmanprep.com",
  /** Private 10 and Private 20: their own targets, made good with money or free sessions. */
  private: {
    /** A missed promise has the cohort's three outcomes (founder, 2026-11-29, replacing "half the price back
     *  or free sessions" of 2026-11-12): the target or more, the promise was kept; half the target or more,
     *  half the price back or `freeSessions` free sessions; under half, the full price back or
     *  `freeSessions` free sessions. The family chooses. A full practice test every week; Private 10 is two
     *  sessions a week at most (founder, 2026-12-30; it was one), Private 20 has no weekly cap; a session past
     *  the package is `extraSessionPrice`. */
    extraSessionPrice: 149.5,
    cancelHours: 24,
    satWithinDays: PRIVATE_SAT_WITHIN_DAYS,
    /** What a private student does for the guarantee. Listed on the guarantee page and in the Terms. */
    requirements: [
      "Attend every session.",
      "Take the full-length practice test each week.",
      `Complete at least ${PRACTICE_PCT}% of the weekly practice.`,
      `Take the SAT within ${PRIVATE_SAT_WITHIN_DAYS} days of the last session.`,
    ],
    packages: {
      "private-10": { freeSessions: 5, weeklyCap: 2 },
      "private-20": { freeSessions: 10, weeklyCap: null },
    },
  },
} as const;

/** Live classes a cohort student may miss and keep the guarantee: two (founder, 2026-12-02: "You
 *  can't miss more than two"). One missed class made up at a workshop counts as attended, not as missed: a
 *  student who misses three and makes one up has missed two, and the guarantee still holds (founder,
 *  2026-12-31: "Yes, it still holds"). Every class counts from the first, the days a student did not show up at the
 *  start included ("Keep 16 of 18, from the first class", the same day). Every screen and rule reads this; nothing else works the number out. */
export const CLASSES_MAY_MISS = MARCH_PROGRAM.totalClasses - GUARANTEE.minClassesAttended;

export type GuaranteeTrack = "cohort" | "private";
export type GuaranteePlanId = keyof typeof GUARANTEE.trackOf;

/** Points promised for a starting score on a track, or null when there is no guarantee. */
export function guaranteedGain(start: number, track: GuaranteeTrack): number | null {
  if (start >= GUARANTEE.noGuaranteeFrom) return null;
  const band = GUARANTEE.bands.find((b) => start <= b.upTo);
  return band ? band[track] : null;
}

/** The most a track promises: the lowest band's number. */
export function guaranteeMax(track: GuaranteeTrack): number {
  return GUARANTEE.bands[0][track];
}

/** SAT scores move in tens, so a band that ends at 1200 is followed by one that starts at 1210. */
const SCORE_STEP = 10;

/** "1200 or lower", "1210 to 1300": the starting scores band `i` covers. */
export function guaranteeBandLabel(i: number): string {
  const band = GUARANTEE.bands[i];
  return i === 0
    ? `${band.upTo} or lower`
    : `${GUARANTEE.bands[i - 1].upTo + SCORE_STEP} to ${band.upTo}`;
}

/**
 * The Pro guarantee (founder, 2026-12-19: "for pro, not necessarily practice"). Self-study, so every
 * requirement is something the portal counts by itself, and the targets sit below the Cohort's.
 * Free, and Pro from a school or a tutor, carry no guarantee. NOT yet read by a lawyer: the Terms section built from this
 * (src/lib/pro-guarantee/words.ts) is flagged for that.
 *
 * - Start: an official SAT only (never the placement exam: nobody supervises it), from the last
 *   `GUARANTEE.baselineMonths` months, sent as the College Board score report. The day it is accepted
 *   the start locks and the `windowDays` days begin; work done before that day does not count.
 * - Work, inside those days: Pro the whole time with no gap, the Daily 10 on `dailyTenDays` different
 *   days, and `fullExams` full-length exams finished.
 * - Final score: an official SAT taken after the work is done, while still on Pro or within
 *   `satAfterProDays` days of Pro ending (founder, 2026-12-19: he does not want a student to stop,
 *   forget it all, and then claim; and a student can always stay on Pro until a test date). Its
 *   report is sent within `GUARANTEE.claimDays` days of the test.
 * - Missed target with every box ticked: `freeProMonths` month of Pro free, so the student can try again
 *   for the next SAT. Never money back (founder, 2026-12-27: "just the free month"). Once per student.
 */
export const PRO_GUARANTEE = {
  planId: "pro",
  /** Starting score up to `upTo`: points promised. Above the last band there is no target, and the
   *  family is told before paying. Founder, 2026-12-19: Pro must stay weaker than the Cohort and
   *  Private guarantees, and +100 covers a start up to 1200 only. Every band stays under the
   *  Cohort's number for the same start (rules.test.ts checks it), so the last band ends at 1400,
   *  where the Cohort drops to 40. */
  bands: [
    { upTo: 1200, gain: 100 },
    { upTo: 1400, gain: 50 },
  ],
  windowDays: 90,
  /** Raised from 60 and 8 on 2026-12-27 (founder: 75 of the days, and 10 exams). */
  dailyTenDays: 75,
  fullExams: 10,
  /** The SAT is taken while Pro is still active, with no gap since the start, or at most this
   *  many days after Pro ends. */
  satAfterProDays: 14,
  freeProMonths: 1,
  claimEmail: GUARANTEE.claimEmail,
} as const;

/**
 * The Pro guarantee as it stood until the change of 2026-12-27: a student whose days began before `until`
 * (Central) keeps these rules to the end, claim included. The days, targets and SAT rule did not change.
 * What a missed target gave: the family's choice of the Pro payments for those days back, or
 * `freeProMonths` more months of Pro.
 */
export const PRO_GUARANTEE_EARLIER = {
  until: "2026-12-28",
  dailyTenDays: 60,
  fullExams: 8,
  freeProMonths: 3,
} as const;

/** The counts and the free months a student's guarantee is judged by, from the day it started. */
export function proRulesFor(startDay: string) {
  const earlier = startDay < PRO_GUARANTEE_EARLIER.until;
  const { dailyTenDays, fullExams, freeProMonths } = earlier
    ? PRO_GUARANTEE_EARLIER
    : PRO_GUARANTEE;
  return { earlier, dailyTenDays, fullExams, freeProMonths };
}

/** Points Pro promises for a starting score, or null when there is no target. */
export function proGuaranteedGain(start: number): number | null {
  return PRO_GUARANTEE.bands.find((b) => start <= b.upTo)?.gain ?? null;
}

/** The lowest starting score with no Pro target: one score step above the last band. */
export const PRO_NO_TARGET_FROM =
  PRO_GUARANTEE.bands[PRO_GUARANTEE.bands.length - 1].upTo + SCORE_STEP;

/** "1200 or lower", "1210 to 1400": the starting scores Pro band `i` covers. */
export function proGuaranteeBandLabel(i: number): string {
  const band = PRO_GUARANTEE.bands[i];
  return i === 0
    ? `${band.upTo} or lower`
    : `${PRO_GUARANTEE.bands[i - 1].upTo + SCORE_STEP} to ${band.upTo}`;
}

/** Who we tell, before they pay, that a program probably isn't worth their money. */
export const INTAKE = { scoreFrom: 1500, minWeeks: 4 } as const;

export const INTAKE_NOTE =
  "Students at every score, 1500 and higher included: at that level a few small weaknesses are left, and the study plan in Pro or a private tutor works on those. If your SAT is less than four weeks away, a program can't finish in time, so start with Pro.";

/**
 * The cohort scholarship (founder decision 2026-11-08): one award to the
 * top-scoring student in each cohort, paid as a refund of the cohort price plus a
 * merit bonus for the rest. The full rules are the "Cohort Scholarship" section of
 * /terms (src/lib/scholarship/terms-section.ts). The app pays the refund of what
 * the family actually paid and makes up the rest with the bonus.
 * Reviewed by a lawyer; the refund plus a bank transfer for the rest (founder, 2026-11-09).
 */
export const COHORT_SCHOLARSHIP = {
  amount: 1500,
  /** The refund part: the cohort price. */
  refund: MARCH_PROGRAM.price,
  /** The merit bonus part: the award minus the refund. */
  meritBonus: Math.max(0, 1500 - MARCH_PROGRAM.price),
  /** The official SAT must be taken on or after the first class and within this many days of the last. */
  satWithinDays: 60,
  /** Days after official scores come out to send the score report (founder, 2026-11-13: one month). */
  claimDays: 30,
  /** Days after approval to pay. */
  payWithinDays: 30,
} as const;

/** The cohort whose card carries the scholarship badge: the class of March 1 (founder, 2026-12-27). */
export const SCHOLARSHIP_COHORT: string = FIRST_COHORT.id;

export const CONTACT = {
  general: "hello@karmanprep.com",
  support: "support@karmanprep.com",
  billing: "billing@karmanprep.com",
} as const;

/** Karman's postal address, in one line ("Karman Prep, PO Box 123, Austin, TX 78701"). Filled, it stands in small letters
 *  at the foot of every email. Empty, the emails that advertise stay off (mail/kinds.ts). */
export const POSTAL_ADDRESS: string = "";

/** Karman's own pages elsewhere. The handle is @KarmanPrep on all four (founder, 2026-11-11). */
export const SOCIALS = {
  facebook: "https://www.facebook.com/KarmanPrep",
  instagram: "https://www.instagram.com/KarmanPrep",
  tiktok: "https://www.tiktok.com/@KarmanPrep",
  youtube: "https://www.youtube.com/@KarmanPrep",
} as const;

/**
 * Enrollment links. Both are optional: when unset, CTAs fall back
 * to the on-site lead form (see LeadForm).
 */
export const ENROLL_LINKS = {
  /** Stripe Payment Link for the $95 refundable cohort deposit (part of the $995). */
  cohortDepositUrl: process.env.NEXT_PUBLIC_COHORT_DEPOSIT_URL || null,
  /** Cal.com (or similar) link for a free private-tutoring strategy call. */
  strategyCallUrl: process.env.NEXT_PUBLIC_STRATEGY_CALL_URL || null,
} as const;

/** The day the Terms of Service in force took effect: said on the page, and kept on every payment
 *  (Stripe metadata `terms`) as the version the buyer agreed to. Change it with the terms. */
export const TERMS_EFFECTIVE = "January 1, 2027";

/** Every value the public lead form may send as `source`. */
export const LEAD_SOURCES = [
  "coming-soon",
  "newsletter",
  "practice-test-2026-12-12",
  "practice-test-self-paced",
  "cohort-march-2027",
  "cohort-may-2027",
  "cohort-june-2027",
  "private",
  "scholarship",
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

/** "$1,495" — whole dollars, US formatting. */
export function formatPrice(amount: number): string {
  return `$${amount.toLocaleString("en-US")}`;
}
