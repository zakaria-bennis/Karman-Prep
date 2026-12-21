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
  hello: "Hi, I'm Karman. A few quick questions and I'll build your SAT plan.",
  helloButton: "Get started",
  /** Looks of the welcome, to compare (/onboarding?look=c, d, e or f). The founder picks one; the
   *  others are then deleted. */
  looks: {
    /** No welcome screen: the fox says hello above the first question. */
    c: { hi: "Hi, I'm Karman." },
    /** Two doors on the welcome itself, so "who is this for" is not a screen of its own. */
    d: {
      say: "Hi, I'm Karman. Let's build your SAT plan.",
      student: "I'm a student",
      parent: "I'm a parent",
    },
    /** One large line low on the landscape, set to the left, with a short paragraph. */
    e: {
      say: "Your SAT plan starts with a few questions.",
      text: "Tell me your test date, your score and how you like to study. I'll build the plan around you.",
    },
    /** A short note from the founder, signed. Draft words: he has not approved them. */
    f: {
      say: "A quick note before we start.",
      note: [
        "Hey, I'm Zakaria. I started Karman.",
        "We built the SAT prep we wish we'd had. The next few questions tell us where you are and where you want to be, so your plan fits you and not an average student.",
        "It takes a couple of minutes. Glad you're here.",
      ],
      sign: "Zakaria Bennis, founder",
    },
  },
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
    headline: "Your latest SAT score",
    field: "SAT score",
    none: "No SAT yet",
  },
  goal: {
    say: "Now the fun part. What score would make you proud?",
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
    say: "This helps us explain things the way that works best for you.",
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
    say: "That's everything. Thanks for sticking with me.",
    title: "A free full-length practice test",
    text: "It's on us. You take it inside the Karman portal, the same one our students use, so you see how we work before you spend anything.",
    gets: [
      "Your score breakdown",
      "Pacing and accuracy for each section, domain and skill",
      "Your weakest skills and how to improve them",
    ],
    start: "Start my free test",
    fits: "Based on your answers, the plan that fits you the best is",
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
    text: "It's on us. Your student takes it inside the Karman portal, the same one our students use, so you both see how we work before you spend anything.",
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
