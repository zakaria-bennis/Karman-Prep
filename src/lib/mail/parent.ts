/*
 * Every email a parent gets, in words. They read these standing up, between two other things: the subject answers
 * the question they have ("is it working?", "did they go?"), and the email gives one way to help. Never blames the
 * student or the parent, and never says more than we know. Pure.
 */
import { LEVEL_NAMES, TOP_LEVEL } from "@/lib/play/mastery";
import { GUARANTEE, PRO_PLAN } from "@/lib/marketing/offer";
import { ASK, capital, type Mail } from "./mail";
import type { EmailRow } from "./look";
import type { Session } from "./student";

/** The level every skill is climbing to. */
const TOP = LEVEL_NAMES[TOP_LEVEL];

// ---------- starting ----------

export const seatReserved = (p: {
  student: string;
  what: string;
  reference: string;
  /** "$995 in full" or "the $95 deposit". */
  paid: string;
  /** The payments still to come, in words; null when it is paid in full. */
  later: string | null;
  /** When everything in Pro opens, for a seat not open yet; null when it is. */
  opens: string | null;
  /** The student reserved it themselves, so the seat is already on their account. */
  byStudent: boolean;
  startUrl: string;
  portalUrl: string;
  claimEmail: string;
}): Mail => ({
  subject: `${p.student}'s seat is saved`,
  peek: "Four small things to do before the first class.",
  picture: "clouds-day",
  title: `${p.student} is in`,
  body: [
    `The seat is ${p.student}'s. Here's what happens next, in order.`,
    {
      steps: [
        {
          do: p.byStudent
            ? "Answer a few quick questions"
            : `Answer a few quick questions about ${p.student}`,
          why: p.byStudent
            ? "The seat is already on the account."
            : `At the end you get ${p.student}'s own link to send. It works once, for one account.`,
          href: p.startUrl,
        },
        {
          do: "Open your parent portal",
          why: `Once ${p.student} says yes to you, it shows attendance, homework, practice scores and where the guarantee stands.`,
          href: p.portalUrl,
        },
        {
          do: `Add ${p.student}'s SAT score report`,
          why: `Upload the PDF from College Board in the portal, or email it to ${p.claimEmail}. No SAT yet? ${p.student} takes the placement exam instead. Either one sets the starting score for the guarantee.`,
        },
        {
          do: "Add a second parent, if you like",
          why: "Forward them the portal link above. It opens for two parents.",
        },
      ],
    },
    { button: "Start here", href: p.startUrl },
    {
      facts: [
        ["What", p.what],
        ["Paid today", p.paid],
        ...(p.later ? ([["Still to come", p.later]] as const) : []),
        [`${PRO_PLAN.name} opens`, capital(p.opens ?? "right away")],
        ["Reference", p.reference],
      ],
    },
  ],
  foot: ASK,
});

export const accountReady = (p: {
  student: string;
  portalUrl: string;
  joinUrl: string;
  /** When everything in Pro opens, for a seat not open yet; null when it is. */
  opens: string | null;
}): Mail => ({
  subject: `${p.student} is set up. One yes, and you can follow along`,
  peek: `Ask ${p.student} to press Connect next to your name.`,
  picture: "lake-day",
  title: `${p.student}'s account is ready`,
  body: [
    `The seat is on ${p.student}'s account. ${p.student} decides who sees their progress, so there's one step left, and it's theirs.`,
    ...(p.opens
      ? [`${p.student} can start today. Everything in ${PRO_PLAN.name} opens ${p.opens}.`]
      : []),
    {
      steps: [
        { do: `Open your parent portal`, href: p.portalUrl },
        { do: `Ask ${p.student} to press Connect next to your name`, href: p.joinUrl },
      ],
    },
    "Then you'll see attendance, homework, practice scores and where the guarantee stands.",
    { button: "Open my parent portal", href: p.portalUrl },
  ],
  foot: "Two parents? Forward this email. The portal opens for both of you.",
});

export const connected = (p: { student: string; url: string }): Mail => ({
  subject: `${p.student} said yes`,
  peek: "Here's what you can see now, and what helps most.",
  picture: "clouds-day",
  title: `You can follow ${p.student} now`,
  body: [
    "You'll see what they practiced, how each exam went and whether they came to class.",
    {
      panel: `What helps most: ask ${p.student} to show you one thing they got wrong and now understand.`,
      kind: "do",
    },
    { button: `See ${p.student}'s progress`, href: p.url },
  ],
});

/** A guest paid for a plan and has no account yet: the way back in, if the tab was closed. */
export const finishSetup = (p: { url: string }): Mail => ({
  subject: "You're paid. One step left",
  peek: "Make an account, and the plan opens.",
  picture: "clouds-day",
  title: "One step left",
  body: [
    "Your payment went through. Make an account, or sign in, and your plan opens.",
    { button: "Open my plan", href: p.url },
  ],
  foot: "This link works for one account. Already finished? You can ignore this email.",
});

// ---------- how it is going ----------

export const week = (p: {
  student: string;
  minutes: string;
  questions: number;
  days: number;
  score: number | null;
  moved: number;
  skillsUp: readonly string[];
  sessions: string | null;
  url: string;
}): Mail => ({
  subject:
    p.days === 0
      ? `${p.student} didn't practice this week`
      : p.moved > 0
        ? `${p.student}'s predicted score went up ${p.moved}`
        : `${p.student} practiced ${p.days} ${p.days === 1 ? "day" : "days"} this week`,
  peek:
    p.days === 0
      ? "One small thing gets them going again."
      : `${p.minutes}, ${p.questions} questions.`,
  picture: "lake-day",
  title: p.days ? `${p.student}'s week` : `A quiet week for ${p.student}`,
  body: [
    p.score !== null && {
      figure: {
        label: "Predicted score",
        value: String(p.score),
        note: p.moved > 0 ? `Up ${p.moved} this week` : "",
      },
    },
    p.days > 0 && {
      facts: [
        ["Days practiced", `${p.days} of 7`],
        ["Time", p.minutes],
        ["Questions", String(p.questions)],
        ...(p.sessions ? ([["Sessions", p.sessions]] as const) : []),
      ],
    },
    p.skillsUp.length > 0 && { panel: `Now ${TOP}: ${p.skillsUp.join(", ")}`, kind: "win" },
    p.days === 0 && {
      panel: `Don't ask them to make up the week. Ask for the Challenge tonight. It's 2 questions.`,
      kind: "do",
    },
    { button: `See ${p.student}'s week`, href: p.url },
  ],
});

export const examDone = (p: {
  student: string;
  exam: string;
  score: number;
  reading: number;
  math: number;
  /** Since their first full-length exam; 0 says nothing. */
  since: number;
  url: string;
}): Mail => ({
  subject: `${p.student} scored ${p.score} on a full-length exam`,
  peek:
    p.since > 0
      ? `Up ${p.since} since the first one.`
      : `Reading and Writing ${p.reading}, Math ${p.math}.`,
  picture: "clouds-day",
  title: `${p.student} finished ${p.exam}`,
  body: [
    {
      figure: {
        label: capital(p.exam),
        value: String(p.score),
        note: p.since > 0 ? `Up ${p.since} since the first one` : "",
      },
    },
    {
      facts: [
        ["Reading and Writing", String(p.reading)],
        ["Math", String(p.math)],
      ],
    },
    "A full exam is a long sit. Say so before you talk about the number. Next, they go over what they missed.",
    { button: "See the exam", href: p.url },
  ],
});

export const lateHomework = (p: {
  student: string;
  work: string;
  due: string;
  url: string;
}): Mail => ({
  subject: `${p.student}'s homework is late`,
  peek: `${p.work}, due ${p.due}.`,
  picture: "river-night",
  title: `${p.student} has late homework`,
  body: [
    { rows: [{ name: p.work, much: `Due ${p.due}`, state: "todo" } satisfies EmailRow] },
    `One late task is easy to fix. Ask ${p.student} which part is stuck, not why it's late.`,
    { button: "See their homework", href: p.url },
  ],
  foot: "You can turn these alerts off in Account.",
});

export const missedSession = (p: {
  student: string;
  what: string;
  day: string;
  /** A class, for its whole group: one is made up at a workshop. A private session has used its hour. */
  group: boolean;
  url: string;
}): Mail => ({
  subject: `${p.student} missed ${p.what}`,
  peek: p.group ? "How to make it up." : "The hour counts as used.",
  picture: "river-night",
  title: `${p.student} wasn't at ${p.what}`,
  body: [
    `It was on ${p.day}, and ${
      p.group
        ? `a class isn't held twice. ${CAN_MAKE_UP}`
        : "the hour counts as used. If something went wrong, tell us in Chat."
    }`,
    { button: p.group ? "See the schedule" : "Open Chat", href: p.url },
  ],
  foot: "You can turn these alerts off in Account.",
});

/** One class is made up this way (GUARANTEE.classMakeUpsAllowed). */
const CAN_MAKE_UP =
  GUARANTEE.classMakeUpsAllowed === 1
    ? "One missed class can be made up: join a live workshop from the Library, and it counts."
    : `Up to ${GUARANTEE.classMakeUpsAllowed} missed classes can be made up by joining live workshops from the Library.`;

/** A session booked, moved or canceled for their student: the parent's copy of the student's email. */
export const sessionNews = (p: {
  kind: "booked" | "moved" | "canceled";
  student: string;
  tutor: string;
  session: Session;
  was?: string;
  hours?: "kept" | "used" | null;
  /** Of a cancel; null when we do not know. */
  by?: "tutor" | "student" | "parent" | null;
  url: string;
}): Mail => {
  const said = { booked: "is booked", moved: "has a new time", canceled: "is canceled" }[p.kind];
  return {
    subject: `${p.student}'s session ${said}: ${p.session.day}`,
    peek: `${p.session.time}, with ${p.tutor}.`,
    picture: p.kind === "canceled" ? "river-night" : "lake-day",
    title: `${p.student}'s session ${said}`,
    body: [
      { session: { ...p.session, who: `${p.student} with ${p.tutor}`, was: p.was } },
      p.by === "tutor" && `${p.tutor} canceled it.`,
      p.by === "student" && `${p.student} canceled it.`,
      p.by === "parent" && "It was canceled from a parent's account.",
      p.hours === "used" && {
        panel: "It was less than 24 hours away, so it counts as an hour used.",
        kind: "do",
      },
      p.hours === "kept" && { panel: "The hour is back in the account.", kind: "win" },
      { button: "Open the schedule", href: p.url },
    ],
    foot: p.kind === "canceled" ? undefined : "The calendar invite is attached.",
  };
};

export const hoursLow = (p: { student: string; left: string; url: string }): Mail => ({
  subject: `${p.student} has ${p.left} left`,
  peek: "Here's how to keep the same tutor and the same time.",
  picture: "lake-day",
  title: `${p.left} left`,
  body: [
    `When ${p.student}'s hours run out, sessions stop. Add hours before then and nothing changes: same tutor, same schedule.`,
    `Add hours in your parent portal, on the Account page.`,
    { button: "Add hours", href: p.url },
  ],
  foot: "Not sure they need more? Reply and ask. We'll tell you honestly.",
});

// ---------- the guarantee and the SAT ----------

export const guaranteeOn = (p: {
  student: string;
  start: number;
  target: number;
  /** What the student has to do, each with how much. */
  needs: readonly (readonly [string, string])[];
  /** What comes back under the target, a whole sentence: each plan has its own (offer.ts). */
  back: string;
  url: string;
}): Mail => ({
  subject: `The guarantee: ${p.student} reaches ${p.target}, or you get money back`,
  peek: "And the short list of what it needs from them.",
  picture: "clouds-day",
  title: `The target is ${p.target}`,
  body: [
    `${p.student} starts at ${p.start}. If the SAT comes back under ${p.target}: ${p.back} It needs these from ${p.student}:`,
    { facts: p.needs },
    "Your portal keeps count, so you'll always know where it stands.",
    { button: "See where it stands", href: p.url },
  ],
  foot: ASK,
});

/** The student has fallen behind on something the guarantee needs: what, and what to do about each while it can
 *  still be put right. Once a requirement is missed for good it says that, once. */
export const guaranteeBehind = (p: {
  student: string;
  /** Each with what to do about it; null when nothing can be. */
  behind: readonly { say: string; todo: string | null }[];
  lost: boolean;
  claimEmail: string;
  url: string;
}): Mail => ({
  subject: p.lost
    ? `${p.student}'s score guarantee has ended`
    : `${p.student} is behind on the score guarantee`,
  peek: p.lost
    ? "What was missed, and who to write to."
    : "What needs attention, and what to do about it.",
  picture: p.lost ? "lake-night" : "lake-day",
  title: p.lost ? "The score guarantee has ended" : `${p.student} can still catch up`,
  body: [
    p.lost
      ? `${p.student}'s score guarantee has ended because a requirement was not met:`
      : `The score guarantee depends on requirements that ${p.student} completes during the program. ${p.behind.length === 1 ? "This one needs" : "These need"} attention now:`,
    { points: p.behind.map((b) => ({ what: b.say, ...(b.todo ? { why: b.todo } : {}) })) },
    p.lost
      ? `Classes, tests and tutoring continue as before. If you believe this is an error, write to ${p.claimEmail}.`
      : "The portal updates as soon as the work is completed.",
    { button: "See where it stands", href: p.url },
  ],
  foot: ASK,
});

export const satWeek = (p: { student: string; day: string; url: string }): Mail => ({
  subject: `${p.student}'s SAT is a week away. Here's how to help`,
  peek: "Mostly: food, sleep and a ride.",
  picture: "lake-day",
  title: "How to help this week",
  body: [
    `The SAT is ${p.day}. The studying is ${p.student}'s part. These are yours:`,
    {
      steps: [
        { do: "Check the test center and the drive", why: "It may not be their own school." },
        {
          do: "Find their photo ID tonight",
          why: "The real card, not expired. A photo or a digital ID is refused.",
        },
        {
          do: "Keep the evenings quiet",
          why: "Sleep this week is worth more than one more practice set.",
        },
      ],
    },
    {
      panel: `The best thing to say: "I'm proud of how hard you worked." Say it before the test, not after the score.`,
      kind: "win",
    },
  ],
});

export const scoresOut = (p: {
  student: string;
  url: string;
  /** Their portal takes the report, for the guarantee. */
  report: boolean;
  /** The last day to send it, "May 5"; null when there is none to say. */
  claimBy: string | null;
}): Mail => ({
  subject: `${p.student}'s SAT score is out`,
  peek: p.report ? "Here's what to do with it." : "Here's where to find it.",
  picture: "clouds-day",
  title: "The score is out",
  body: [
    `It's in ${p.student}'s College Board account. Let them be the one to tell you.`,
    ...(p.report
      ? [
          `Then have them add the score report in their portal, under Settings, Guarantee${p.claimBy ? `, by ${p.claimBy}` : ""}. If the score did not reach the target, ${p.student} sends the claim there, and we email you the decision.`,
        ]
      : []),
    { button: `See ${p.student}'s progress`, href: p.url },
  ],
  foot: ASK,
});

// ---------- money ----------

export const trialEnding = (p: {
  student: string;
  plan: string;
  day: string;
  amount: string;
  /** What one payment covers: "month", "3 months". */
  covers: string;
  url: string;
}): Mail => ({
  subject: `${p.student}'s free trial ends ${p.day}`,
  peek: `Then it's ${p.amount}. Cancel before that and you pay nothing.`,
  picture: "river-day",
  title: `${p.student}'s free trial ends ${p.day}`,
  body: [
    `That day ${p.amount} is taken for the first ${p.covers}, and ${p.plan} stays on for ${p.student}.`,
    "Not the right fit? Cancel before then with the button below and you pay nothing.",
    { button: "Open the plan", href: p.url },
  ],
  foot: ASK,
});

export const paymentComing = (p: {
  student: string;
  what: string;
  amount: string;
  day: string;
  left: string;
  url: string;
}): Mail => ({
  subject: `${p.amount} on ${p.day} for ${p.student}'s ${p.what}`,
  peek: p.left,
  picture: "lake-day",
  title: `Your next payment is ${p.day}`,
  body: [
    {
      facts: [
        ["Amount", p.amount],
        ["For", `${p.student}'s ${p.what}`],
        ["After this", p.left],
      ],
    },
    "There's nothing to do if your card is still good.",
    { button: "Open my account", href: p.url },
  ],
  foot: ASK,
});

export const cardFailed = (p: {
  student: string;
  what: string;
  amount: string;
  retry: string | null;
  /** The plan is off until this is paid, though the card is tried again. */
  off?: boolean;
  url: string;
}): Mail => ({
  subject: `Your card was declined for ${p.student}'s ${p.what}`,
  peek: "It takes a minute to fix.",
  picture: "river-night",
  title: "The payment didn't go through",
  body: [
    `Your bank said no to ${p.amount} for ${p.student}'s ${p.what}. It's usually an expired card.`,
    p.retry
      ? p.off
        ? `${p.student}'s plan is paused until it's paid. Their work is all still there. We'll try again ${p.retry}.`
        : `Nothing changes for ${p.student}. We'll try again ${p.retry}.`
      : `${p.student}'s plan is paused until it's paid. Their work is all still there.`,
    { button: "Update my card", href: p.url },
  ],
  foot: ASK,
});

export const bankFailed = (p: {
  what: string;
  amount: string;
  paused: string | null;
  url: string;
}): Mail => ({
  subject: "Your bank payment didn't go through",
  peek: "Nothing was charged. You can pay another way.",
  picture: "river-night",
  title: "Your bank payment didn't go through",
  body: [
    `Your bank didn't send the ${p.amount} for ${p.what}, so nothing was charged.`,
    p.paused &&
      `${p.paused} was on while your bank sent it. It's paused until the payment is made.`,
    { button: "Pay another way", href: p.url },
  ],
  foot: ASK,
});

export const refunded = (p: { amount: string; what: string; days: string }): Mail => ({
  subject: `${p.amount} is on its way back to you`,
  peek: `It takes ${p.days} to show up.`,
  picture: "lake-day",
  title: `We sent back ${p.amount}`,
  body: [
    `That's your refund for ${p.what}. It goes back to the card or bank you paid with and takes ${p.days} to show up.`,
    "Nothing else to do.",
  ],
  foot: ASK,
});
