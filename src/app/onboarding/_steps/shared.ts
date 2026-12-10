export type Role = "student" | "parent";

/** Where the goal wheel opens. With a score, a little above it. With none ("No SAT yet") the lowest
 *  score on the wheel is 400, and 150 above that is no one's goal: the wheel opens in the middle of
 *  the scale, where the score wheel opens too. */
export const GOAL_STEP_UP = 150;
export const GOAL_START_NO_SCORE = 1200;
export const goalStart = (score: number | null): number =>
  score === null ? GOAL_START_NO_SCORE : Math.min(1600, score + GOAL_STEP_UP);

/** Every word of the plan-finder (/onboarding). Short and plain; no dashes. Each question is one a test
 *  prep company needs answered to place a student (founder, 2026-11-14), and each feeds the plan
 *  (lib/onboarding/recommend-plan.ts). */
export const FINDER = {
  hello: "Welcome. I'm Karman. Let's find your plan.",
  helloButton: "Take off",
  next: "Continue",
  role: {
    say: "Who's flying with us?",
    headline: "Who is this for?",
    student: ["I'm the student", "I'm taking the SAT."],
    parent: ["I'm a parent", "My child is taking the SAT."],
    parentBusy: "Setting up your parent account",
  },
  month: {
    say: "Where are we headed?",
    headline: "Which SAT are you taking?",
    notSure: "Not sure yet",
  },
  score: {
    say: "Where are we taking off from?",
    headline: "Your latest SAT score",
    field: "SAT score",
    none: "No SAT yet",
  },
  goal: {
    say: "And where do you want to land?",
    headline: "Your goal score",
    field: "Goal score",
  },
  time: {
    say: "A College Board and Khan Academy study linked 20 hours of practice to a 115-point average gain.",
    headline: "How much time can you give the SAT each week?",
    options: [
      [2, "2 to 3 hours"],
      [5, "4 to 6 hours"],
      [8, "7 to 10 hours"],
      [12, "More than 10 hours"],
    ] as [number, string][],
  },
  study: {
    say: "Be honest. There's no wrong answer.",
    headline: "How do you study for the SAT best?",
    options: {
      on_my_own: "On my own. I stick to a plan.",
      with_checkins: "With a teacher and a set class time.",
      needs_structure: "I put it off unless someone is expecting me.",
    },
  },
  miss: {
    say: "This tells me how to teach you.",
    headline: "When you miss an SAT question, what helps?",
    options: {
      quick: "Reading the explanation is enough.",
      average: "A few more questions like it.",
      slower: "Someone walking me through it.",
    },
  },
  prior: {
    say: "Last one.",
    headline: "Have you prepped for the SAT before?",
    options: {
      first_time: "No, this is my first time.",
      worked: "Yes, and my score improved.",
      didnt_move: "Yes, but my score didn't improve.",
    },
  },
  /** The last screen gives something back before anything is sold (founder, 2026-11-28: ending on a
   *  price was "way too harsh"): the Free plan's own full-length test, taken in the portal, which
   *  tracks everything and gives advice. The plan that fits is one quiet line under it, with no price. */
  plan: {
    say: "Thanks. Here's something for your time.",
    title: "A free full-length practice test",
    text: "It's on us, with no card. You take it inside the Karman portal, the same one our students use, so you see how we work before you spend anything.",
    gets: [
      "Your score breakdown",
      "Pacing and accuracy for each section, domain and skill",
      "Your weakest skills and how to improve them",
    ],
    start: "Start my free test",
    fits: "Based on your answers, the plan that fits you the best is",
    all: "See every plan",
    /** After a call is booked in its pop-up: back to this page. */
    backToPlan: "Back to my plan",
    /** A parent cannot take the test: they send their student a link, which first makes the
     *  student's account and then opens the test (founder, 2026-11-28). */
    send: "Send the link to my student",
    sent: "Link copied. Paste it in a message to your student.",
    shared: "Sent. The link works once, for 7 days.",
    /** Some browsers won't open the share sheet after the link is made: it is shown to copy. */
    link: "Your student's link",
    /** Account before anything that matters: a signed-out parent makes theirs first, so the link
     *  can connect the student's account to it. */
    first: "You'll make your parent account first, so the link connects to you.",
    message: "Here is your free Karman placement exam. Make your account, then start it:",
    busy: "One moment",
  },
} as const;

/** The same questions, asked of a parent about their student (founder, 2026-11-25: a parent answers
 *  for their student, then sees the plan). Only the words that say "you" change. */
export const FINDER_PARENT = {
  ...FINDER,
  month: { ...FINDER.month, headline: "Which SAT is your student taking?" },
  score: { ...FINDER.score, headline: "Your student's latest SAT score" },
  goal: {
    ...FINDER.goal,
    say: "And where should they land?",
    headline: "Your student's goal score",
  },
  time: {
    ...FINDER.time,
    headline: "How much time can your student give the SAT each week?",
  },
  study: {
    ...FINDER.study,
    headline: "How does your student study best?",
    options: {
      on_my_own: "On their own. They stick to a plan.",
      with_checkins: "With a teacher and a set class time.",
      needs_structure: "They put it off unless someone is expecting them.",
    },
  },
  miss: {
    ...FINDER.miss,
    say: "This tells me how to teach them.",
    headline: "When your student misses an SAT question, what helps?",
  },
  prior: {
    ...FINDER.prior,
    headline: "Has your student prepped for the SAT before?",
    options: {
      first_time: "No, this is their first time.",
      worked: "Yes, and their score improved.",
      didnt_move: "Yes, but their score didn't improve.",
    },
  },
  plan: {
    ...FINDER.plan,
    text: "It's on us, with no card. Your student takes it inside the Karman portal, the same one our students use, so you both see how we work before you spend anything.",
    gets: [
      "Their score breakdown",
      "Pacing and accuracy for each section, domain and skill",
      "Their weakest skills and how to improve them",
    ],
  },
} as const;

/** Karman's answer to the scores: the distance, said plainly. */
export function gapLine(baseline: number | null, goal: number): string {
  if (baseline === null) return `A ${goal}. Good place to land.`;
  const gap = goal - baseline;
  if (gap <= 0) return `You're already at ${baseline}. Let's climb past ${goal}.`;
  return `From ${baseline} to ${goal}. That's ${gap} points to gain.`;
}

/** Where the fox's two moments rest on the filmed descent. Their words sit on the film with no card
 *  behind them, so each rests where the words were measured to read in both films (dark and light), with
 *  the ink the page gives there (BRIGHT_FROM, lib/footage/frames.ts). The film still flies through the
 *  grey frames between steps. Measured 2026-12-09, PR 469; the table is in tests/unit/footage. */
export const HELLO_AT = 0.15;
export const GAP_AT = 0.35;
/** The plan-finder's steps (OnboardingClient.tsx), in order. */
export const ONBOARDING_STEPS = [
  "hello",
  "role",
  "month",
  "score",
  "goal",
  "gap",
  "time",
  "study",
  "miss",
  "prior",
  "plan",
] as const;
/** The reserve welcome flow's steps (components/site/reserve/RegistrationFlight.tsx), in order. */
export const RESERVE_STEPS = [
  "hello",
  "score",
  "goal",
  "gap",
  "hardest",
  "times",
  "note",
  "entry",
] as const;
/** The step that shows the gap line ("From 1200 to 1600…"). */
export const GAP_STEP = 5;

/** The reserve welcome flow (components/site/reserve/RegistrationFlight.tsx) has the same two moments, at
 *  its steps 0 (hello) and 3 (gap line), and drifts on while each step is on screen, so a moment must read
 *  from where it arrives to where it stops. Its hello drifts RESERVE_DRIFT, 0.13 to 0.17 (the light film's
 *  sky is too grey before 0.12, the dark film's turns bright at 0.19). Its gap line carries a small link
 *  ("Change the scores", body text: 4.5 to 1) as well as the headline, and on a phone no one point passes
 *  the link in both films (dark reads it only up to 0.33, light only from 0.36), so the gap line holds still
 *  at its own film's point, RESERVE_GAP_AT. The questions after keep RESERVE_LEG. Measured 2026-12-09,
 *  PR 469; the light point moved from 0.34 to 0.38 with the re-cut film (PR 596), where the light film
 *  passes through bright cloud: under the line it is brighter than the old film was at 0.34. The readings
 *  are in tests/unit/footage/onboarding-rest.test.ts. */
export type Film = "dark" | "light";
export const RESERVE_LEG = 0.065;
export const RESERVE_DRIFT = 0.04;
export const RESERVE_HELLO_FROM = 0.13;
export const RESERVE_GAP_STEP = 3;
export const RESERVE_GAP_AT: Record<Film, number> = { dark: 0.33, light: 0.38 };
export function reserveBaseAt(step: number, film: Film): number {
  const hello = RESERVE_HELLO_FROM;
  const gap = RESERVE_GAP_AT[film];
  if (step <= 0) return hello;
  if (step === RESERVE_GAP_STEP) return gap;
  if (step < RESERVE_GAP_STEP) return hello + ((gap - hello) * step) / RESERVE_GAP_STEP;
  return gap + (step - RESERVE_GAP_STEP) * RESERVE_LEG;
}
/** How far the reserve welcome drifts while step `step` is on screen: the gap line holds still. */
export function reserveDriftAt(step: number): number {
  return step === RESERVE_GAP_STEP ? 0 : RESERVE_DRIFT;
}

/** How far down the filmed descent the plan-finder rests at a step, from HELLO_AT to 1: the questions
 *  before the gap line share the short leg down to it, the ones after share the rest. */
export function flownAt(step: number, total: number): number {
  const last = total - 1;
  if (step <= 0) return HELLO_AT;
  if (step >= last) return 1;
  if (step <= GAP_STEP) return HELLO_AT + ((GAP_AT - HELLO_AT) * step) / GAP_STEP;
  return GAP_AT + ((1 - GAP_AT) * (step - GAP_STEP)) / (last - GAP_STEP);
}
