export type Role = "student" | "parent";

/** Where the goal wheel opens. With a score, 200 above it (2026-12-21: an opening number worth aiming
 *  for; the student can still turn it down). With none ("No SAT yet") the lowest
 *  score on the wheel is 400, and 150 above that is no one's goal: the wheel opens in the middle of
 *  the scale, where the score wheel opens too. */
export const GOAL_STEP_UP = 200;
export const GOAL_START_NO_SCORE = 1200;
export const goalStart = (score: number | null): number =>
  score === null ? GOAL_START_NO_SCORE : Math.min(1600, score + GOAL_STEP_UP);

/** Kept in the tab: the answers, and where the tap before the account was headed (a path on this site). */
export const KEEP = "karman:finder";
/** The answers are on the new account and its level check is next: a page loaded again opens there. */
export const READY = "karman:finder:ready";
export const GO_NEXT = "karman:finder:next";
export const NOT_SURE = "not_sure";

/** Where a new account lands when it was made on the plan-finder's own account step (AccountStep.tsx):
 *  this flow again, signed in, which then goes on to where the tap was headed (OnboardingClient.tsx).
 *  The mark tells the page to say so at once instead of opening on the welcome. */
export const ACCOUNT_SAVED = "/onboarding?saved=1";
/** Where Google and Microsoft come back to (sso-callback/page.tsx). */
export const ACCOUNT_CALLBACK = "/onboarding/sso-callback";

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
  math: {
    say: "This tells me what to teach you first.",
    headline: "Which math class are you in now?",
    field: "Math class",
    none: "Another class, or none right now",
  },
  english: {
    say: "This sets how hard your first reading questions are.",
    headline: "Which English class are you in now?",
    field: "English class",
    none: "Another class, or none right now",
  },
  time: {
    say: "Pick what you can really keep up. The plan fits around it.",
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
    text: "It's 22 questions and takes about 30 minutes. At the end, you see:",
    gets: [
      "Your estimated SAT score",
      "Your level in each SAT section",
      "The skills costing you the most points",
      "Your study plan",
    ],
    start: "Find my score",
    fits: "Your answers point to the",
    all: "See every plan",
    /** Beside a private package: the optional free call, booked in its pop-up. */
    call: "Or book a free call first",
    /** After a call is booked in its pop-up: back to this page. */
    backToPlan: "Back to my plan",
    /** A parent cannot take the test: they send their student a link, which first makes the
     *  student's account and then opens the test (founder, 2026-11-28). */
    send: "Send invitation link",
    sent: "Link copied. Paste it in a message to your student.",
    shared: "Sent. It works once, for a week.",
    /** Some browsers won't open the share sheet after the link is made: it is shown to copy. */
    link: "Your student's link",
    /** The parent's own label for who it is for (student-invite-model.ts). */
    who: "Your student's first name",
    /** Account before anything that matters: a signed-out parent makes theirs first, so the link
     *  can connect the student's account to it. */
    first: "You'll make your parent account first, so the link connects to you.",
    message: "Here is your free Karman level check. Make your account, then start it:",
    busy: "One moment",
  },
  /** The account is made: one press starts the level check (ReadyStep.tsx). */
  ready: {
    say: "You're all set.",
    title: "Ready to find your score?",
    text: "It's 22 questions and takes about 30 minutes. You start with Reading and Writing, take a short break, then do Math.",
    start: "Start my level check",
    busy: "One moment",
  },
  /** The account, made inside the flow (founder, 2026-12-21: a student who taps "Find my score" is
   *  never sent away to the sign-up page). AccountStep.tsx. No dashes, and never an order. */
  account: {
    say: "One quick step, so your score and plan are saved.",
    title: "Make your account",
    /** Headed to a plan instead of the level check. */
    planSay: "One quick step, so your plan is saved.",
    planTitle: "Save your plan",
    google: "Continue with Google",
    microsoft: "Continue with Microsoft",
    or: "or",
    email: "Email address",
    emailGo: "Continue with email",
    password: {
      say: "Nice to have you. Pick a password, then I'll send a code to your email.",
      title: "What should your password be?",
      field: "Password",
      show: "Show",
      hide: "Hide",
      go: "Continue",
      met: "done",
      unmet: "still needed",
    },
    code: {
      say: "I sent a 6 digit code to",
      /** The email already has an account: the same code signs them in. */
      sayBack: "Welcome back. I sent a sign in code to",
      title: "What's the code we sent you?",
      field: "6 digit code",
      go: "Continue",
      again: "Send a new code",
      sentAgain: "A new code is on its way.",
      change: "Use a different email",
    },
    busy: "One moment",
    /** Back from making the account, on the way to where the tap was headed. */
    done: "Saved. Opening your next step.",
    /** Back from Google or Microsoft, while the account is finished. */
    returning: "One moment. I'm saving your account.",
    problems: {
      email: "That email doesn't look quite right. Mind taking another look?",
      code: "That code didn't match. You can try it once more, or get a new one.",
      expired: "That code ran out. A new one is one tap away.",
      tries: "That was a few too many tries. A new code will fix it.",
      password: "That password needs a little more. The list shows what's missing.",
      leaked: "That password has shown up in a data leak, so it isn't safe. Another one will work.",
      slow: "That was a lot of tries in a row. Give it a minute, then it will work again.",
      // the sign-in service keeps its place in a cookie: with none allowed it never starts
      cookies: "Your browser is blocking cookies. Allow them for this site, then try again.",
      noEmail: "Type your email first.",
      short: "Type all six digits of the code.",
      // the same email was started again in another tab, or too long ago
      gone: "That one was replaced or ran out. Press Continue for a fresh code.",
      offline: "We couldn't connect. Once your internet is back, this will work.",
      provider: "That didn't open. Your email works here too.",
      preview: "This computer's preview can't make accounts. The live site can.",
      other: "Something went wrong on our side. It should work in a moment.",
    },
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
  math: {
    ...FINDER.math,
    say: "This tells me what to teach them first.",
    headline: "Which math class is your student in now?",
  },
  english: {
    ...FINDER.english,
    say: "This sets how hard their first reading questions are.",
    headline: "Which English class is your student in now?",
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
    options: { ...FINDER.miss.options, slower: "Someone walking them through it." },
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
    title: "First, find out where they stand",
    text: "It's 22 questions and takes about 30 minutes. At the end, your student sees:",
    gets: [
      "Their estimated SAT score",
      "Their level in each SAT section",
      "The skills costing them the most points",
      "Their study plan",
    ],
  },
} as const;

/** Karman's answer to the scores: the distance, said plainly. */
export function gapLine(baseline: number | null, goal: number, parent = false): string {
  const at = parent ? "They're already at" : "You're already at";
  if (baseline === null)
    return `A ${goal}. Love it. Next, we find where ${parent ? "they start" : "you start"}.`;
  const gap = goal - baseline;
  if (baseline >= 1600) return `${at} ${baseline}, the top score. Let's keep it there.`;
  if (gap <= 0) return `${at} ${baseline}. Let's push past ${goal}.`;
  return `From ${baseline} to ${goal}. That's ${gap} points. Let's go get them.`;
}

/** Where the fox's two moments rest on the valley (lib/valley; founder, 2026-12-19: no break from the home
 *  page): the hello at the first place, where the home page opens; the gap line where the valley turns. A
 *  patch of mist sits behind the words (intake.css). The readings are in
 *  tests/unit/valley/onboarding-rest.test.ts. */
export const HELLO_AT = 0;
export const GAP_AT = 0.42;
/** The plan-finder's steps (OnboardingClient.tsx), in order. */
export const ONBOARDING_STEPS = [
  "hello",
  "role",
  "month",
  "score",
  "goal",
  "gap",
  "math",
  "english",
  "time",
  "study",
  "miss",
  "prior",
  "plan",
] as const;
export type StepName = (typeof ONBOARDING_STEPS)[number];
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
 *  moment must read from where it arrives to where it stops. Its hello drifts 0.01 to 0.05. Its gap line carries a small link ("Change the
 *  scores", body text: 4.5 to 1) as well as the headline, and holds still. The questions after keep
 *  RESERVE_LEG. Measured 2026-12-23; the readings are in tests/unit/valley/onboarding-rest.test.ts. */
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

/** How far along the valley the plan-finder rests at a step, from HELLO_AT to 1 (its far end): the questions
 *  before the gap line share the leg down to it, the ones after share the rest. */
export function flownAt(step: number, total: number): number {
  const last = total - 1;
  if (step <= 0) return HELLO_AT;
  if (step >= last) return 1;
  if (step <= GAP_STEP) return HELLO_AT + ((GAP_AT - HELLO_AT) * step) / GAP_STEP;
  return GAP_AT + ((1 - GAP_AT) * (step - GAP_STEP)) / (last - GAP_STEP);
}
