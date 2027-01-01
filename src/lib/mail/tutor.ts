/*
 * Every email a tutor gets, in words. A tutor's time is their income: each one saves them a step, or is not sent.
 * Outside tutors run their own business on Karman; Karman's own tutors work for us. Pure.
 */
import { ASK, type Mail } from "./mail";
import type { EmailRow } from "./look";
import type { Session } from "./student";

// ---------- outside tutors ----------

export const welcomeTutor = (p: {
  first: string | null;
  code: string;
  link: string;
  seats: number;
  url: string;
}): Mail => ({
  subject: `Your code is ${p.code}`,
  peek: "Send it to one student today. That's the whole setup.",
  picture: "clouds-day",
  title: p.first ? `Welcome, ${p.first}` : "Welcome to Karman",
  body: [
    `Your students get in with one code. It's good for up to ${p.seats} at a time, and they pay nothing.`,
    { figure: { label: "Your code", value: p.code } },
    {
      steps: [
        { do: "Send one student your link", why: p.link, href: p.link },
        { do: "They take the level check", why: "22 questions. You see what they miss." },
        {
          do: "Open their page before you next meet",
          why: "It says what to teach first, and why they miss it.",
        },
      ],
    },
    { button: "Open my portal", href: p.url },
  ],
  foot: ASK,
});

export const studentJoined = (p: {
  student: string;
  count: number;
  seats: number;
  url: string;
}): Mail => ({
  subject: `${p.student} just joined you`,
  peek: `${p.count} of ${p.seats} seats used.`,
  picture: "clouds-day",
  title: `${p.student} is in`,
  body: [
    `When ${p.student} finishes the level check, their page shows what to teach first.`,
    { button: `Open ${p.student}'s page`, href: p.url },
  ],
  foot: `That's ${p.count} of your ${p.seats} seats.`,
});

export const tutorCardFailed = (p: {
  amount: string;
  retry: string | null;
  /** The day the plan stops unless this is paid; null once it has. */
  until: string | null;
  students: number;
  url: string;
}): Mail => ({
  subject: "Your card was declined",
  peek: "It takes a minute to fix.",
  picture: "river-night",
  title: "Your payment didn't go through",
  body: [
    `Your bank said no to ${p.amount}. It's usually an expired card.`,
    p.retry ? `We'll try again ${p.retry}.` : null,
    p.until
      ? `Everything still works until ${p.until}. If it isn't paid by then, your plan is paused, and so is Pro for your ${p.students} ${p.students === 1 ? "student" : "students"}. Their work is saved.`
      : `Your plan is paused, and so is Pro for your ${p.students} ${p.students === 1 ? "student" : "students"}. Their work is saved.`,
    { button: "Update my card", href: p.url },
  ],
  foot: ASK,
});

export const tutorPlanEnded = (p: { students: number; url: string }): Mail => ({
  subject: "Your plan has ended",
  peek: "Your students keep their accounts and their work.",
  picture: "river-night",
  title: "Your plan has ended",
  body: [
    `Your ${p.students === 1 ? "student keeps their account and work" : `${p.students} students keep their accounts and work`}, on the free plan. Start again whenever you like.`,
    { button: "Start again", href: p.url },
  ],
  foot: "Something we should have done better? Reply and tell us.",
});

// ---------- Karman's own tutors ----------

// Somebody who applied to teach (/teach), from the link to a laptop to the last word. Nobody is named, and nothing is
// said of a video, a card or a round that was not.

type Applicant = { first: string | null };
const thanks = (first: string | null, rest = "") =>
  first ? `Thank you, ${first}` : `Thank you${rest}`;
const LIVE = "Live with the founder";

/** They asked for it, to go on at a laptop. */
export const applicationLink = (p: Applicant & { url: string; days: number }): Mail => ({
  subject: "Your application to teach at Karman",
  peek: "Open it on your laptop and continue where you left off.",
  picture: "clouds-day",
  title: "Continue on your laptop",
  body: [
    "Open this link on your laptop. Everything you've filled in comes with it.",
    { button: "Continue my application", href: p.url },
    `It works on one device, for ${p.days} days or until you send your application. Keep it to yourself.`,
  ],
  foot: "You didn't ask for this? You can ignore it.",
});

export const applicationReceived = (
  p: Applicant & { lessons: number; hear: string; reference: string; url: string }
): Mail => ({
  subject: "We have your application",
  peek: `You'll hear from us by ${p.hear}.`,
  picture: "clouds-day",
  title: thanks(p.first, " for applying"),
  body: [
    `Your application to teach at Karman arrived${
      p.lessons ? `, with your resume and ${p.lessons === 1 ? "your lesson" : "both lessons"}` : ""
    }. We read every application with care, and you'll hear from us by ${p.hear}.`,
    { button: "See where it stands", href: p.url },
    { figure: { label: "Your reference", value: p.reference } },
  ],
  foot: "Something to add or correct? Reply to this email.",
});

/** Round two, or round three: they choose one of the times. */
export const applicationInvite = (
  p: Applicant & { round: "call" | "exam"; thanks: string; url: string }
): Mail =>
  p.round === "call"
    ? {
        subject: "We'd love to see you teach",
        peek: "Choose a time for your teaching call.",
        picture: "lake-day",
        title: p.first ? `We'd love to see you teach, ${p.first}` : "We'd love to see you teach",
        body: [
          "Thank you for your application. The next round is a teaching call over video, live with the founder. You'll teach, and we'll talk about your experience.",
          { button: "Choose a time", href: p.url },
        ],
        foot: "None of the times work? Reply to this email.",
      }
    : {
        subject: "The next round is a full-length SAT",
        peek: "Choose a time that works for you.",
        picture: "lake-day",
        title: "The next round is a full-length SAT",
        body: [
          `You take it live with the founder. Afterward we'll send you ${p.thanks} to thank you for your time.`,
          "We don't share exam scores. We'll tell you our decision.",
          { button: "Choose a time", href: p.url },
        ],
        foot: "None of the times work? Reply to this email.",
      };

export const applicationBooked = (
  p: Applicant & { round: "call" | "exam"; day: string; time: string; join: string; url: string }
): Mail => ({
  subject: `${p.round === "call" ? "Your teaching call" : "Your exam"}: ${p.day}`,
  peek: `${p.time}. The link to join is inside.`,
  picture: "lake-day",
  title: p.round === "call" ? "Your teaching call is booked" : "Your exam is booked",
  body: [
    { session: { day: p.day, time: p.time, who: LIVE } },
    { button: "Join", href: p.join },
    p.round === "call"
      ? "Be somewhere quiet, on a computer with a camera and a microphone."
      : "Be somewhere quiet, on a computer with a camera and a microphone, with scratch paper beside you. We don't share exam scores. We'll tell you our decision.",
  ],
  foot: "Need another time? Reply to this email.",
});

/** They go on. `card`: the gift card, when it has been sent. */
export const applicationThrough = (p: Applicant & { card: string | null }): Mail => ({
  subject: "Your teaching call",
  peek: "We really enjoyed our time with you.",
  picture: "clouds-day",
  title: p.first
    ? `We really enjoyed our time with you, ${p.first}`
    : "We really enjoyed our time with you",
  body: [
    "We'd like to go on to the next round with you. We'll reach out very shortly with the details.",
    p.card &&
      `We've also sent you a ${p.card} gift card, in an email of its own, as a small thank-you for your time.`,
  ],
  foot: ASK,
});

/** The exam is over. What it came to is never told. */
export const applicationDone = (p: Applicant & { by: string }): Mail => ({
  subject: "Thank you for taking the exam",
  peek: `You'll have our decision by ${p.by}.`,
  picture: "clouds-day",
  title: p.first
    ? `Thank you for giving us your day, ${p.first}`
    : "Thank you for giving us your day",
  body: [
    `We'll email you our decision by ${p.by}. We don't share exam scores, so the decision is what you'll hear from us.`,
  ],
  foot: ASK,
});

/** All three rounds are over, and he pressed Accept. The link opens a tutor account for this email only
 *  (src/lib/apply/open-account.ts). */
export const applicationAccepted = (p: Applicant & { url: string; days: number }): Mail => ({
  subject: p.first
    ? `${p.first}, we'd like you to teach with us`
    : "We'd like you to teach with us",
  peek: "Your application is accepted. Here is how to set up your account.",
  picture: "clouds-day",
  title: "We'd like you to teach with us",
  body: [
    "Thank you for your lessons, your teaching call and your exam. The next step is your tutor account.",
    `Sign up with this email address, the one you applied with. The link works once, for ${p.days} days.`,
    { button: "Set up my account", href: p.url },
  ],
  foot: ASK,
});

/** He pressed Decline, in any round. `met`: they gave a teaching call, or more. */
export const applicationDeclined = (p: Applicant & { met: boolean }): Mail => ({
  subject: "Your application to teach at Karman",
  peek: "Thank you for the time you put into it.",
  picture: "clouds-day",
  title: thanks(p.first, " for applying"),
  body: [
    p.met
      ? "Thank you for applying to teach at Karman, and for the time you spent with us. We've decided not to go on to the next round together. We know how much work you put into this, and it was good to meet you."
      : "Thank you for applying to teach at Karman. We've decided not to go on to the next round together. We know how much work you put into your application, and we're grateful for it.",
    "We wish you the best with your teaching.",
  ],
});

export const welcomeKarmanTutor = (p: { first: string; url: string }): Mail => ({
  subject: `Welcome to the team, ${p.first}`,
  peek: "Three things to connect before your first session.",
  picture: "clouds-day",
  title: `Welcome to the team, ${p.first}`,
  body: [
    "Three things to connect, once. Then Karman handles the booking, the links and the pay.",
    {
      steps: [
        { do: "Your calendar", why: "Students can only book the hours you open." },
        { do: "Zoom", why: "Every session gets its own link, made for you." },
        { do: "Your bank", why: "So we can pay you." },
      ],
    },
    { button: "Set up my account", href: p.url },
  ],
  foot: ASK,
});

export const newStudent = (p: {
  student: string;
  score: number | null;
  goal: number | null;
  sat: string | null;
  weakest: readonly string[];
  url: string;
}): Mail => ({
  subject: `Your new student: ${p.student}`,
  peek: p.weakest[0] ? `Start with ${p.weakest[0]}.` : "Say hello before your first session.",
  picture: "lake-day",
  title: `Meet ${p.student}`,
  body: [
    {
      facts: [
        ...(p.score ? ([["Score now", String(p.score)]] as const) : []),
        ...(p.goal ? ([["Goal", String(p.goal)]] as const) : []),
        ...(p.sat ? ([["SAT", p.sat]] as const) : []),
      ],
    },
    p.weakest.length > 0 && "Losing the most points on:",
    p.weakest.length > 0 && {
      rows: p.weakest.map((name): EmailRow => ({ name, much: "", state: "todo" })),
    },
    { button: `Open ${p.student}'s page`, href: p.url },
  ],
});

export const sessionNews = (p: {
  kind: "booked" | "moved" | "canceled";
  student: string;
  session: Session;
  was?: string;
  /** What to teach, from the student's own page; null when it isn't known yet. */
  teach?: string | null;
  url: string;
}): Mail => {
  const said = { booked: "booked you", moved: "moved your session", canceled: "canceled" }[p.kind];
  return {
    subject: `${p.student} ${said}: ${p.session.day}`,
    peek: p.kind === "canceled" ? "That time is open again." : `${p.session.time}.`,
    picture: p.kind === "canceled" ? "river-night" : "lake-day",
    title: `${p.student} ${said}`,
    body: [
      { session: { ...p.session, who: `With ${p.student}`, was: p.was } },
      p.kind !== "canceled" && p.teach && `Worth teaching: ${p.teach}.`,
      p.kind === "canceled"
        ? { button: "Open my schedule", href: p.url }
        : { button: "Open the brief", href: p.url },
    ],
  };
};

export const weekAhead = (p: {
  first: string | null;
  sessions: readonly { day: string; time: string; student: string }[];
  owed: number;
  url: string;
}): Mail => ({
  subject: `${p.sessions.length} ${p.sessions.length === 1 ? "session" : "sessions"} this week`,
  peek: p.sessions[0] ? `First: ${p.sessions[0].student}, ${p.sessions[0].day}.` : "",
  picture: "lake-day",
  title: p.first ? `${p.first}, your week` : "Your week",
  body: [
    { facts: p.sessions.map((s) => [s.student, `${s.day}, ${s.time}`] as const) },
    p.owed > 0 && {
      panel: `${p.owed} ${p.owed === 1 ? "status" : "statuses"} to parents still to send.`,
      kind: "do",
    },
    { button: "Open my week", href: p.url },
  ],
});

export const statusDue = (p: {
  student: string;
  day: string;
  /** A draft from the session's transcript is waiting. */
  drafted: boolean;
  url: string;
}): Mail => ({
  subject: `${p.student}'s parents are waiting to hear`,
  peek: p.drafted ? "It's drafted. Read it, change it, send it." : "A few lines is enough.",
  picture: "river-day",
  title: `How did ${p.student}'s session go?`,
  body: [
    p.drafted
      ? `The status for ${p.day} is drafted. Read it, fix what's wrong, and send it while you still remember the session.`
      : `The status for ${p.day} isn't written yet. Write it while you still remember the session.`,
    { button: p.drafted ? "Read the draft" : "Write it", href: p.url },
  ],
});

export const studentSlipping = (p: { student: string; what: string; url: string }): Mail => ({
  subject: `${p.student} is slipping`,
  peek: p.what,
  picture: "river-night",
  title: `Check in with ${p.student}`,
  body: [
    `${p.what} A short message from you works better than one from us.`,
    { button: `Message ${p.student}`, href: p.url },
  ],
});

export const paid = (p: {
  net: string;
  gross: string;
  fee: string | null;
  sessions: number;
  hours: string;
  arrives: string;
  url: string;
}): Mail => ({
  subject: `${p.net} is on its way`,
  peek: p.arrives,
  picture: "clouds-day",
  title: "You got paid",
  body: [
    { figure: { label: "Sent to your bank", value: p.net } },
    {
      facts: [
        ["Sessions", String(p.sessions)],
        ["Hours", p.hours],
        ["Earned", p.gross],
        ["Fee", p.fee ?? "None"],
        ["Arrives", p.arrives],
      ],
    },
    { button: "See my earnings", href: p.url },
  ],
  foot: ASK,
});

// ---------- schools ----------

export const schoolInvite = (p: {
  from: string;
  school: string;
  admin: boolean;
  url: string;
}): Mail => ({
  subject: `${p.from} added you to ${p.school} on Karman`,
  peek: "Sign in with this email address and your classes are there.",
  picture: "lake-day",
  title: `Join ${p.school}`,
  body: [
    `${p.from} added you as ${p.admin ? "an administrator" : "a teacher"}. Karman shows you what each student misses on the SAT, so you know what to teach next.`,
    "Sign in with this email address, and your classes are there.",
    { button: "Open my classes", href: p.url },
  ],
  foot: ASK,
});
