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
        { do: "Send one student your link", why: p.link },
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

/** To someone who applied to teach (/teach). Promises only what happens: a person looks. */
export const applicationReceived = (p: { first: string | null; reference: string }): Mail => ({
  subject: "We have your application",
  peek: "Your resume and your video both arrived.",
  picture: "clouds-day",
  title: p.first ? `Thanks, ${p.first}` : "Thanks for applying",
  body: [
    "Your application to teach at Karman is in, with your resume and your video.",
    {
      steps: [
        {
          do: "We watch you teach",
          why: "A person at Karman reads your application and watches your video.",
        },
        { do: "We talk", why: "If it looks like a fit, we email you to set up a call." },
      ],
    },
    { figure: { label: "Your reference", value: p.reference } },
  ],
  foot: "Something to add or correct? Reply to this email.",
});

/** He pressed Accept. The link opens a tutor account for this email only (src/lib/apply/open-account.ts). */
export const applicationAccepted = (p: {
  first: string | null;
  url: string;
  days: number;
}): Mail => ({
  subject: p.first
    ? `${p.first}, we'd like you to teach with us`
    : "We'd like you to teach with us",
  peek: "Your application is accepted. Here is how to set up your account.",
  picture: "clouds-day",
  title: "We'd like you to teach with us",
  body: [
    "Thank you for your application and your video. The next step is your tutor account.",
    `Sign up with this email address, the one you applied with. The link works once, for ${p.days} days.`,
    { button: "Set up my account", href: p.url },
  ],
  foot: ASK,
});

/** He pressed Decline. */
export const applicationDeclined = (p: { first: string | null }): Mail => ({
  subject: "Your application to teach at Karman",
  peek: "Thank you for the time you put into it.",
  picture: "clouds-day",
  title: p.first ? `Thank you, ${p.first}` : "Thank you for applying",
  body: [
    "Thank you for applying to teach at Karman, and for the time you put into your video. We've decided not to go ahead with your application.",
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
  /** Moved by Karman because the tutor asked, not by the family. */
  asked?: boolean;
  url: string;
}): Mail => {
  const said = { booked: "booked you", moved: "moved your session", canceled: "canceled" }[p.kind];
  const title = p.asked ? `Your session with ${p.student} has moved` : `${p.student} ${said}`;
  return {
    subject: `${title}: ${p.session.day}`,
    peek: p.kind === "canceled" ? "That time is open again." : `${p.session.time}.`,
    picture: p.kind === "canceled" ? "river-night" : "lake-day",
    title,
    body: [
      p.asked && "You asked for another time, and it is moved.",
      { session: { ...p.session, who: `With ${p.student}`, was: p.was } },
      p.kind !== "canceled" && p.teach && `Worth teaching: ${p.teach}.`,
      p.kind === "canceled"
        ? { button: "Open my schedule", href: p.url }
        : { button: "Open the brief", href: p.url },
    ],
  };
};

/** The tutor asked to move a session, and it was left where it is. */
export const moveKept = (p: {
  student: string;
  session: Session;
  /** The time they suggested. */
  to: string;
  url: string;
}): Mail => ({
  subject: `Your session with ${p.student} stays on ${p.session.day}`,
  peek: "You asked to move it.",
  picture: "lake-day",
  title: `Your session with ${p.student} stays where it is`,
  body: [
    `You asked to move it to ${p.to}. It keeps the time it has:`,
    { session: { ...p.session, who: `With ${p.student}` } },
    { button: "Open my schedule", href: p.url },
  ],
});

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
      panel: `You still owe parents ${p.owed} ${p.owed === 1 ? "status" : "statuses"}, for sessions you taught.`,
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
      ? `The status to the parents for ${p.day}'s session is drafted. Read it, fix what's wrong, and send it while you still remember the session.`
      : `The status to the parents for ${p.day}'s session isn't written yet. Write it while you still remember the session.`,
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
