export type Role = "student" | "parent";

/** Where the goal wheel opens. With a score, 200 above it (2026-12-21: an opening number worth aiming
 *  for; the student can still turn it down). With none ("No SAT yet") the lowest
 *  score on the wheel is 400, and 150 above that is no one's goal: the wheel opens in the middle of
 *  the scale, where the score wheel opens too. */
export const GOAL_STEP_UP = 200;
export const GOAL_START_NO_SCORE = 1200;
export const goalStart = (score: number | null): number =>
  score === null ? GOAL_START_NO_SCORE : Math.min(1600, score + GOAL_STEP_UP);

/** Every word of the plan-finder (/onboarding). Short and plain; no dashes. Each question is one a test
 *  prep company needs answered to place a student (founder, 2026-11-14), and each feeds the plan
 *  (lib/onboarding/recommend-plan.ts). */
export const FINDER = {
  hello: "Hi, I'm Karman. Let's build your SAT plan.",
  helloButton: "Get started",
  next: "Continue",
  role: {
    say: "Nice to meet you. Quick one first.",
    headline: "Who is this for?",
    student: ["I'm the student", "I'm taking the SAT."],
    parent: ["I'm a parent", "My child is taking the SAT."],
    parentBusy: "Setting up your parent account",
  },
  month: {
    say: "Your test date tells me how much time we have.",
    headline: "Which SAT are you taking?",
    notSure: "Not sure yet",
  },
  score: {
    say: "No judgment here. I just need a starting point.",
    headline: "What's your latest SAT score?",
    field: "SAT score",
    none: "I haven't taken the SAT yet",
  },
  goal: {
    say: "Now the fun part. Aim high, the plan is built to get you there.",
    headline: "What score are you aiming for?",
    field: "Goal score",
  },
  time: {
    say: "20 hours of practice is linked to a 115-point average gain (College Board and Khan Academy study).",
    headline: "How much time can you give the SAT each week?",
    options: [
      [2, "2 to 3 hours"],
      [5, "4 to 6 hours"],
      [8, "7 to 10 hours"],
      [12, "More than 10 hours"],
    ] as [number, string][],
  },
  study: {
    say: "Be honest. There's no wrong answer here.",
    headline: "How do you study best?",
    options: {
      on_my_own: "On my own. I stick to a plan.",
      with_checkins: "With a teacher and a set class time.",
      needs_structure: "I put it off unless someone is expecting me.",
    },
  },
  miss: {
    say: "This helps us explain things the way that works best for you.",
    headline: "When you miss an SAT question, what helps?",
    options: {
      quick: "Reading the explanation is enough.",
      average: "A few more questions like it.",
      slower: "Someone walking me through it.",
    },
  },
  prior: {
    say: "Last one, promise.",
    headline: "Have you prepped for the SAT before?",
    options: {
      first_time: "No, this is my first time.",
      worked: "Yes, and my score improved.",
      didnt_move: "Yes, but my score didn't improve.",
    },
  },
  /** The last screen opens the level check (founder, 2026-12-20: 12 Reading and Writing and 10 Math,
   *  ending in an estimated SAT score), free, before anything is sold. The plan that fits is one quiet
   *  line under it, with no price. */
  plan: {
    say: "Got it. Your plan is ready to build.",
    title: "First, let's find your real score",
    text: "It's 22 questions and takes about 30 minutes. At the end you see your estimated SAT score and the exact skills costing you points.",
    gets: [
      "Your estimated SAT score",
      "Your level in Reading and Writing and in Math",
      "The skills costing you the most points",
    ],
    start: "Find my score",
    free: "Free. It takes one account, so your score is saved.",
    fits: "Your answers point to the",
    all: "See every plan",
    /** Beside a private package: the optional free call, booked in its pop-up. */
    call: "Or book a free call first",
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
    message: "Here is your free Karman level check. Make your account, then start it:",
    busy: "One moment",
  },
} as const;

/** The same questions, asked of a parent about their student (founder, 2026-11-25: a parent answers
 *  for their student, then sees the plan). Only the words that say "you" change. */
export const FINDER_PARENT = {
  ...FINDER,
  month: { ...FINDER.month, headline: "Which SAT is your student taking?" },
  score: {
    ...FINDER.score,
    headline: "What's your student's latest SAT score?",
    none: "They haven't taken the SAT yet",
  },
  goal: {
    ...FINDER.goal,
    say: "Now the fun part. Aim high, the plan is built to get them there.",
    headline: "What score should your student aim for?",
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
    say: "This helps us explain things the way that works best for them.",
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
    title: "First, let's find their real score",
    text: "It is 22 questions and takes about 30 minutes. At the end your student sees an estimated SAT score and the exact skills costing them points.",
    gets: [
      "Their estimated SAT score",
      "Their level in Reading and Writing and in Math",
      "The skills costing them the most points",
    ],
  },
} as const;

/** Karman's answer to the scores: the distance, said plainly. */
export function gapLine(baseline: number | null, goal: number): string {
  if (baseline === null) return `A ${goal}. Love it. Next, we find where you start.`;
  const gap = goal - baseline;
  if (gap <= 0) return `You're already at ${baseline}. Let's push past ${goal}.`;
  return `From ${baseline} to ${goal}. That's ${gap} points. Let's go get them.`;
}

/** Where the fox's two moments rest on the valley (lib/valley, the home page's landscape; founder,
 *  2026-12-19: the forms keep the home page's background). Their words sit on the landscape with no card
 *  behind them, so each rests where the words were measured to read by day and by night. The hello rests
 *  high in the haze, where the home page's headline sits; the gap line rests where the valley opens to the
 *  water. By day a patch of mist sits behind the words (intake.css). Measured 2026-12-19; the readings are
 *  in tests/unit/valley/onboarding-rest.test.ts. */
export const HELLO_AT = 0.03;
export const GAP_AT = 0.42;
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
 *  its steps 0 (hello) and 3 (gap line), and drifts on while each step is on screen (RESERVE_DRIFT), so a
 *  moment must read from where it arrives to where it stops. Its hello drifts 0.01 to 0.05: past 0.07 the
 *  night's ivory words meet the bright cloud (2.8 at 0.09). Its gap line carries a small link ("Change the
 *  scores", body text: 4.5 to 1) as well as the headline, and holds still. The questions after keep
 *  RESERVE_LEG. Measured 2026-12-19; the readings are in tests/unit/valley/onboarding-rest.test.ts. */
export const RESERVE_LEG = 0.065;
export const RESERVE_DRIFT = 0.04;
export const RESERVE_HELLO_FROM = 0.01;
export const RESERVE_GAP_STEP = 3;
export const RESERVE_GAP_AT = GAP_AT;
export function reserveBaseAt(step: number): number {
  const hello = RESERVE_HELLO_FROM;
  if (step <= 0) return hello;
  if (step === RESERVE_GAP_STEP) return RESERVE_GAP_AT;
  if (step < RESERVE_GAP_STEP) return hello + ((RESERVE_GAP_AT - hello) * step) / RESERVE_GAP_STEP;
  return RESERVE_GAP_AT + (step - RESERVE_GAP_STEP) * RESERVE_LEG;
}
/** How far the reserve welcome drifts while step `step` is on screen: the gap line holds still. */
export function reserveDriftAt(step: number): number {
  return step === RESERVE_GAP_STEP ? 0 : RESERVE_DRIFT;
}

/** How far along the valley the plan-finder rests at a step, from HELLO_AT to 1 (the sea): the questions
 *  before the gap line share the leg down to it, the ones after share the rest. */
export function flownAt(step: number, total: number): number {
  const last = total - 1;
  if (step <= 0) return HELLO_AT;
  if (step >= last) return 1;
  if (step <= GAP_STEP) return HELLO_AT + ((GAP_AT - HELLO_AT) * step) / GAP_STEP;
  return GAP_AT + ((1 - GAP_AT) * (step - GAP_STEP)) / (last - GAP_STEP);
}
