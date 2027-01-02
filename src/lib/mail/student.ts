/*
 * Every email a student gets, in words. The voice: a coach who knows them. One idea and one thing to do in each;
 * the subject says something true about THEM, never about us. Numbers are always their own. No exclamation marks,
 * no guilt, no invented urgency (CLAUDE.md, Marketing honesty). Pure.
 */
import { SUPPORT } from "@/lib/tutor-parent/model";
import { LEVEL_NAMES, TOP_LEVEL } from "@/lib/play/mastery";
import { ASK, capital, type Mail } from "./mail";
import type { EmailRow } from "./look";

/** The level every skill is climbing to. */
const TOP = LEVEL_NAMES[TOP_LEVEL];

export interface Session {
  /** "Tuesday, January 5" and "5:00 to 6:00 PM", in the reader's own time zone. */
  day: string;
  time: string;
}
export const named = (first: string | null, rest: string) =>
  first ? `${first}, ${rest}` : rest.charAt(0).toUpperCase() + rest.slice(1);

// ---------- starting ----------

export const welcomeFree = (p: { first: string | null; url: string }): Mail => ({
  subject: "Let's find your starting score",
  peek: "22 questions. Then you study what costs you the most.",
  picture: "clouds-day",
  title: named(p.first, "let's find your starting score"),
  body: [
    "Most SAT prep starts at chapter one. Yours starts with what you miss.",
    "Take the level check first. It's 22 questions, and it shows which skills are costing you points.",
    { button: "Start the level check", href: p.url },
  ],
  foot: ASK,
});

export const welcomePlan = (p: {
  first: string | null;
  plan: string;
  /** Whether the level check is already done. */
  checked: boolean;
  url: string;
}): Mail => ({
  subject: `${p.plan} is on. Here's where to start`,
  peek: p.checked
    ? "Your study plan is ready, hardest-hitting skills first."
    : "22 questions, and your study plan builds itself.",
  picture: "clouds-day",
  title: named(p.first, `welcome to ${p.plan}`),
  body: p.checked
    ? [
        "Your study plan is ready. It opens with the skills that are costing you the most points, and it changes as you improve.",
        "You never have to decide what to study. Open it and press the first thing.",
        { button: "Open my study plan", href: p.url },
      ]
    : [
        "One thing first: the level check. It's 22 questions, and it builds your study plan around the skills that are costing you the most points.",
        "After that you never have to decide what to study. You open Karman and press the first thing.",
        { button: "Start the level check", href: p.url },
      ],
  foot: ASK,
});

export const levelCheckWaiting = (p: { first: string | null; url: string }): Mail => ({
  offer: true,
  subject: "22 questions, and you'll know your number",
  peek: "It's the fastest way to find out what to study.",
  picture: "river-day",
  title: "Studying without a score is guessing",
  body: [
    `${p.first ? `${p.first}, your` : "Your"} level check is still waiting. It's 22 questions.`,
    "At the end you get an estimated score and a list: the skills to fix first, in order.",
    { button: "Take the level check", href: p.url },
  ],
});

export const levelCheckDone = (p: {
  first: string | null;
  score: number;
  goal: number | null;
  /** The three that cost the most, worst first. */
  skills: readonly string[];
  url: string;
}): Mail => ({
  subject: `Your starting score: ${p.score}`,
  peek: p.skills.length
    ? `And the ${p.skills.length === 1 ? "skill" : `${p.skills.length} skills`} to fix first.`
    : "And your study plan is ready.",
  picture: "clouds-day",
  title: "This is your starting line",
  body: [
    {
      figure: {
        label: "Estimated SAT score",
        value: String(p.score),
        note: p.goal && p.goal > p.score ? `${p.goal - p.score} to your goal of ${p.goal}` : "",
      },
    },
    `You don't raise a score by studying everything. You raise it by fixing what costs you the most.${p.skills.length ? " For you, that's:" : " Your study plan is built that way."}`,
    p.skills.length > 0 && {
      rows: p.skills.map((name): EmailRow => ({ name, much: "", state: "todo" })),
    },
    { button: p.skills.length ? "Start with the first one" : "Open my study plan", href: p.url },
  ],
});

// ---------- studying ----------

export const homeworkSet = (p: {
  tutor: string;
  due: string;
  tasks: readonly EmailRow[];
  url: string;
}): Mail => ({
  subject: `${p.tutor} picked your homework`,
  peek: `${p.tasks.length} ${p.tasks.length === 1 ? "thing" : "things"}, due ${p.due}.`,
  picture: "river-day",
  title: `Due ${p.due}`,
  body: [
    `${p.tutor} chose these from what you missed.`,
    { rows: p.tasks },
    { button: "Start the first one", href: p.url },
  ],
});

export const skillUp = (p: {
  first: string | null;
  skill: string;
  next: string | null;
  url: string;
}): Mail => ({
  subject: `You reached ${TOP} in ${p.skill}`,
  peek: p.next ? `Next up: ${p.next}.` : "That one used to cost you points.",
  picture: "clouds-day",
  title: `${p.skill}: ${TOP}`,
  body: [
    `${p.first ? `${p.first}, this` : "This"} one used to cost you points. Now it earns them.`,
    p.next && `Next on your plan is ${p.next}.`,
    { button: p.next ? `Start ${p.next}` : "Open my plan", href: p.url },
  ],
});

export const examDone = (p: {
  first: string | null;
  exam: string;
  score: number;
  reading: number;
  math: number;
  /** Their best before this one, when there was one. */
  best: number | null;
  mistakes: number;
  url: string;
}): Mail => {
  const up = p.best !== null && p.score > p.best ? p.score - p.best : 0;
  return {
    subject: up ? `${p.score}. Your best score yet` : `You scored ${p.score} on ${p.exam}`,
    peek: `Reading and Writing ${p.reading}, Math ${p.math}.`,
    picture: up ? "clouds-day" : "lake-day",
    title: up ? "Your best score yet" : `${capital(p.exam)}, done`,
    body: [
      {
        figure: {
          label: capital(p.exam),
          value: String(p.score),
          note: up ? `Up ${up} from your last best` : "",
        },
      },
      {
        facts: [
          ["Reading and Writing", String(p.reading)],
          ["Math", String(p.math)],
        ],
      },
      p.mistakes
        ? `The next points are in the ${p.mistakes} ${p.mistakes === 1 ? "question" : "questions"} you missed. Go over them while you still remember why you picked what you picked.`
        : "You didn't miss one. Take a day off.",
      p.mistakes
        ? { button: "Go over my mistakes", href: p.url }
        : { button: "See my score", href: p.url },
    ],
  };
};

export const weekDone = (p: {
  first: string | null;
  minutes: string;
  questions: number;
  days: number;
  skillsUp: readonly string[];
  /** Predicted score now, and how it moved in the week. */
  score: number | null;
  moved: number;
  next: string | null;
  url: string;
}): Mail => ({
  subject: p.skillsUp.length
    ? `Your week: ${p.questions} questions, ${p.skillsUp.length} ${p.skillsUp.length === 1 ? "skill" : "skills"} up`
    : `Your week: ${p.minutes}, ${p.questions} questions`,
  peek: p.next ? `Next week starts with ${p.next}.` : "Here's what it added up to.",
  picture: "lake-day",
  title: named(p.first, "here's your week"),
  body: [
    p.score !== null && {
      figure: {
        label: "Predicted score",
        value: String(p.score),
        note: p.moved > 0 ? `Up ${p.moved} this week` : "",
      },
    },
    {
      facts: [
        ["Time", p.minutes],
        ["Questions", String(p.questions)],
        ["Days you practiced", `${p.days} of 7`],
      ],
    },
    p.skillsUp.length > 0 && {
      panel: `Up to ${TOP}: ${p.skillsUp.join(", ")}`,
      kind: "win",
    },
    p.next && `Next week starts with ${p.next}.`,
    { button: "See my week", href: p.url },
  ],
});

/** Once, after seven quiet days. Never a second time (student-email/model.ts, quietSince). */
export const comeBack = (p: {
  first: string | null;
  small: string;
  minutes: string;
  url: string;
}): Mail => ({
  offer: true,
  subject: `${p.minutes} is enough to start again`,
  peek: "Your plan moved itself around the days you missed.",
  picture: "river-day",
  title: "Pick up where you left off",
  body: [
    `${p.first ? `${p.first}, life` : "Life"} gets busy. Your study plan already moved itself around the days you missed, so start from today.`,
    { panel: `Start small: ${p.small}. About ${p.minutes}.`, kind: "do" },
    { button: "Start", href: p.url },
  ],
});

// ---------- sessions ----------

export const booked = (p: {
  first: string | null;
  tutor: string;
  session: Session;
  joinUrl: string | null;
}): Mail => ({
  subject: `Booked: ${p.session.day} with ${p.tutor}`,
  peek: `${p.session.time}. The invite is attached.`,
  picture: "lake-day",
  title: "You're booked",
  body: [
    { session: { ...p.session, who: `With ${p.tutor}` } },
    `Come with one question you got wrong and still don't understand. That's the best way to use the hour.`,
    p.joinUrl && { button: "Join the session", href: p.joinUrl },
  ],
  foot: "The calendar invite is attached. Need to move it? Do that in Schedule, at least 24 hours before.",
});

export const moved = (p: {
  tutor: string;
  session: Session;
  was: string;
  joinUrl: string | null;
}): Mail => ({
  subject: `New time: ${p.session.day} with ${p.tutor}`,
  peek: `${p.session.time}. The old time is off your calendar.`,
  picture: "lake-day",
  title: "Your session moved",
  body: [
    { session: { ...p.session, who: `With ${p.tutor}`, was: p.was } },
    p.joinUrl && { button: "Join the session", href: p.joinUrl },
  ],
  foot: "The new calendar invite is attached, and it replaces the old one.",
});

export const canceled = (p: {
  tutor: string;
  session: Session;
  /** What it means for their hours; null when the plan has none. */
  hours: "kept" | "used" | null;
  /** Null when we do not know. */
  by?: "tutor" | "student" | "parent" | null;
  url: string;
}): Mail => ({
  subject: `Canceled: ${p.session.day} with ${p.tutor}`,
  peek:
    p.hours === "used"
      ? "It was less than 24 hours away, so it used an hour."
      : "Pick a new time whenever you're ready.",
  picture: "river-night",
  title: "This session is canceled",
  body: [
    { session: { ...p.session, who: `With ${p.tutor}` } },
    p.by === "tutor" && `${p.tutor} canceled it.`,
    p.by === "student" && "You canceled it.",
    p.by === "parent" && "Your parent canceled it.",
    p.hours === "used" && {
      panel: "It was less than 24 hours away, so it counts as an hour used.",
      kind: "do",
    },
    p.hours === "kept" && { panel: "Your hour is back in your account.", kind: "win" },
    { button: "Pick a new time", href: p.url },
  ],
});

export const missedSession = (p: {
  first: string | null;
  tutor: string;
  day: string;
  /** It was today where they are. */
  today: boolean;
  url: string;
}): Mail => ({
  subject: `${p.tutor} missed you ${p.today ? "today" : `on ${p.day.split(",")[0]}`}`,
  peek: "Here's how to catch up.",
  picture: "river-night",
  title: named(p.first, "we missed you"),
  body: [
    `You had a session with ${p.tutor} on ${p.day}. The hour counts as used. If something came up, tell ${p.tutor}, and book your next one in Schedule.`,
    { button: `Message ${p.tutor}`, href: p.url },
  ],
});

/** A class they weren't in. */
export const missedClass = (p: Parameters<typeof missedSession>[0]): Mail => ({
  subject: `You missed ${p.today ? "today's class" : `${p.day.split(",")[0]}'s class`}`,
  peek: "You can make one up at a live workshop.",
  picture: "river-night",
  title: named(p.first, "we missed you in class"),
  body: [
    `Your class with ${p.tutor} was on ${p.day}. If something came up, tell ${p.tutor}. You can make up one missed class: join a live workshop from your Library, and it counts.`,
    { button: "See the workshops", href: p.url },
  ],
});

export const firstClass = (p: {
  first: string | null;
  tutor: string;
  session: Session;
  size: number;
  url: string;
}): Mail => ({
  subject: `Your first class is ${p.session.day}`,
  peek: `${p.session.time}, with ${p.tutor}.`,
  picture: "clouds-day",
  title: named(p.first, "your first class is coming"),
  body: [
    { session: { ...p.session, who: `With ${p.tutor}` } },
    `There are at most ${p.size} of you, so you'll be asked what you think. Being wrong out loud is how this works.`,
    {
      steps: [
        { do: "Open the class page once before then", why: "The link to join is there." },
        { do: "Have paper and a pencil", why: "You'll work problems, not just watch." },
      ],
    },
    { button: "Open my class", href: p.url },
  ],
});

export const workshopOff = (p: {
  title: string;
  day: string;
  next: string | null;
  url: string;
}): Mail => ({
  subject: `${p.title} is called off`,
  peek: p.next ? `The next one is ${p.next}.` : "We'll tell you when there's a new date.",
  picture: "river-night",
  title: "This workshop is called off",
  body: [
    `The workshop "${p.title}" won't happen on ${p.day}. Sorry for the change of plans.`,
    p.next
      ? `The next workshop is ${p.next}. Your spot isn't moved for you, so save one if you can make it.`
      : "When there's a new date, it'll be in your Library.",
    { button: "Open my Library", href: p.url },
  ],
});

// ---------- the SAT ----------

export const satWeek = (p: { first: string | null; day: string; url: string }): Mail => ({
  subject: "One week to go. Do less, but do it well",
  peek: "Three things to do, and none of them is cramming.",
  picture: "lake-day",
  title: "One week to go",
  body: [
    `Your SAT is ${p.day}. You can't learn ten new things this week, and you don't need to. Make sure of what you know.`,
    {
      steps: [
        { do: "Go over your last exam's mistakes", why: "They're the likeliest to come up again." },
        {
          do: "Finish exam setup in Bluebook",
          why: "Do it on the laptop or tablet you're bringing. It opens 5 days before.",
        },
        { do: "Go to bed at the same time every night", why: "Start now, not the night before." },
      ],
    },
    { button: "Go over my mistakes", href: p.url },
  ],
});

// The list is College Board's own ("What to Bring" and the Fall 2026 proctor manual, read 2026-12-23): an ID on a
// phone is refused, a printed ticket is preferred, a phone or smartwatch is collected. Read it again each season.
export const satEve = (p: { first: string | null }): Mail => ({
  subject: "Tomorrow. Close the laptop",
  peek: "Pack your bag, then do nothing.",
  picture: "lake-night",
  title: "You've done the work",
  body: [
    `${p.first ? `${p.first}, nothing` : "Nothing"} you study tonight will help as much as sleep. Pack this, set two alarms, and stop.`,
    {
      rows: [
        { name: "Admission ticket", much: "Printed, from Bluebook", state: "todo" },
        { name: "Photo ID", much: "The real card, not expired", state: "todo" },
        { name: "Laptop or tablet", much: "Fully charged", state: "todo" },
        { name: "Charger", much: "In case there's an outlet", state: "todo" },
        { name: "Pencil or pen", much: "Scratch paper is given", state: "todo" },
        { name: "Snack and water", much: "For the break", state: "todo" },
      ],
    },
    "Bluebook has a calculator built in. Bring your own only if you like it better. Leave your smartwatch at home.",
    "If a question looks impossible tomorrow, mark it and move on. Get the points you know first, then come back to it.",
  ],
  foot: "Good luck. We'll be thinking of you.",
});

export const satDone = (p: { first: string | null; out: string | null }): Mail => ({
  subject: "You did it. Take the day off",
  peek: p.out ? `Scores come out around ${p.out}.` : "No homework today.",
  picture: "clouds-day",
  title: named(p.first, "you did it"),
  body: [
    "No homework today. Go outside, eat something good, and don't look up the answers.",
    p.out && `Scores come out around ${p.out}. We'll remind you then.`,
  ],
  foot: "How did it go? Reply and tell us.",
});

export const scoresOut = (p: { first: string | null; url: string }): Mail => ({
  subject: "SAT scores are out. How did you do?",
  peek: "Add yours and see how far you've come.",
  picture: "clouds-day",
  title: "What did you get?",
  body: [
    "Your score is in your College Board account. Download the report and add it to Karman.",
    "You'll see how far you've come. If it's under your target, your guarantee claim starts with that report.",
    { button: "Add my score", href: p.url },
  ],
});

// ---------- people and the plan ----------

export const parentAsked = (p: { first: string | null; parent: string; url: string }): Mail => ({
  subject: `${p.parent} wants to follow your progress`,
  peek: "It's your call. Here's what they would see.",
  picture: "lake-day",
  title: `Let ${p.parent} follow along?`,
  body: [
    "If you say yes, they see your practice and homework, your scores, whether you came to class and where your guarantee stands. They may get an email about it too.",
    "They can't see your messages with other students. You can turn it off whenever you like.",
    { button: "Answer", href: p.url },
  ],
  foot: `Don't know ${p.parent}? Ignore this email, and nothing is shared.`,
});

export const nudge = (p: {
  first: string;
  teacher: string;
  school: string;
  about: string;
  url: string;
}): Mail => ({
  subject: `${p.teacher} noticed something`,
  peek: p.about,
  picture: "river-day",
  title: `A note from ${p.teacher}`,
  body: [
    { quote: p.about, from: `${p.teacher}, ${p.school}` },
    { button: "Open my homework", href: p.url },
  ],
});

export const trialEnding = (p: {
  first: string | null;
  plan: string;
  day: string;
  amount: string;
  /** What one payment covers: "month", "3 months". */
  covers: string;
  url: string;
}): Mail => ({
  subject: `Your free trial ends ${p.day}`,
  peek: `Then it's ${p.amount}. Cancel before that and you pay nothing.`,
  picture: "river-day",
  title: `Your free trial ends ${p.day}`,
  body: [
    `That day ${p.amount} is taken for the first ${p.covers}, and ${p.plan} stays on.`,
    "Not for you? Cancel before then and you pay nothing.",
    { button: "Open my plan", href: p.url },
  ],
  foot: ASK,
});

export const cardFailed = (p: {
  plan: string;
  amount: string;
  retry: string | null;
  /** The plan is off until this is paid, though the card is tried again. */
  off?: boolean;
  url: string;
}): Mail => ({
  subject: "Your card was declined",
  peek: "It takes a minute to fix.",
  picture: "river-night",
  title: "Your payment didn't go through",
  body: [
    `Your bank said no to ${p.amount} for ${p.plan}. It's usually an expired card.`,
    p.retry
      ? p.off
        ? `${p.plan} is paused until it's paid. Your work is all still there. We'll try again ${p.retry}.`
        : `${p.plan} is still on. We'll try again ${p.retry}.`
      : `${p.plan} is paused until it's paid. Your work is all still there.`,
    { button: "Update my card", href: p.url },
  ],
  foot: ASK,
});

export const planEnded = (p: { first: string | null; plan: string; url: string }): Mail => ({
  subject: `${p.plan} has ended. Your work hasn't gone anywhere`,
  peek: "Your scores, mistakes and streaks are saved.",
  picture: "river-night",
  title: `${p.plan} has ended`,
  body: [
    `${p.first ? `${p.first}, everything` : "Everything"} you did is saved: your scores, your mistakes and your study plan. You're on the free plan now.`,
    { button: "See what's free", href: p.url },
  ],
  foot: "Something we should have done better? Reply and tell us.",
});

/** The answer to a Pro guarantee claim. `gives` is what it brings, in one sentence. */
export const claimApproved = (p: { first: string | null; gives: string; url: string }): Mail => ({
  subject: named(p.first, "your guarantee claim is approved"),
  peek: p.gives,
  picture: "river-day",
  title: "Your claim is approved",
  body: [
    "We checked your score report, and you did everything the guarantee asks.",
    p.gives,
    { button: "Open my guarantee", href: p.url },
  ],
  foot: ASK,
});

export const claimRefused = (p: { first: string | null; reason: string; url: string }): Mail => ({
  subject: named(p.first, "about your guarantee claim"),
  peek: "We checked it, and here is why it was not approved.",
  picture: "river-night",
  title: "Your claim was not approved",
  body: [
    "We checked your score report and your claim. This is the reason:",
    { quote: p.reason, from: SUPPORT },
    "If you think we got it wrong, reply to this email and tell us.",
    { button: "Open my guarantee", href: p.url },
  ],
  foot: ASK,
});
