// Every word of the tutor application mockup (/dev/tutor-application). Not the live site's copy: once the founder says yes,
// the words move to src/lib/marketing/site-copy.ts.
// The three amounts are his (2026-12-31). The two thank-yous are for time given live: only he sends them, one per person,
// after he has met the applicant. Nothing is sent by itself, and nothing is given for the application.
import { SAMPLE_DAYS } from "./when";

const named = (before: string, first: string) => (first ? `${before}, ${first}` : before);

export const W = {
  open: {
    title: "Teach the SAT at Karman",
    line: "You'll teach both sections, live and online, in one-on-one sessions, small classes and workshops. We're looking for people who love teaching and are really good at it. If the best part of your day is when a student finally understands, this is the place for you.",
    go: "Start your application",
    /** The drawing beside the words, for somebody who cannot see it, and its one press. */
    shapes:
      "Points of light gather into what a tutor draws every day: a 30-60-90 triangle, a 45-45-90 triangle, the quadratic formula, keep, change, flip, and a semicolon between two sentences.",
    hold: "Hold the drawing still",
  },
  form: {
    go: "Continue",
    optional: "optional",
    adult: "I am 18 or older",
    above: "Choose one",
    beside: "Choose",
    find: "Type to search",
    nothing: "No country by that name",
    earlier: "Earlier month",
    later: "Later month",
  },
  files: {
    score: "SAT score report",
    scoreHint: "An image: a photo or a screenshot",
    resume: "Resume",
    resumeHint: "A PDF",
    sending: "Uploading",
    replace: "Replace",
  },
  video: {
    reading: {
      title: "Teach us two questions",
      line: "One reading, one math. Press Record and the first one appears. Read it, then teach it to the camera as if a student were with you, in up to four minutes.",
      clear: "We look for clear teaching, not a perfect take.",
      use: "Yes, on to math",
    },
    math: {
      title: "Now the math question",
      line: "Same as before. Press Record and it appears, then teach it to the camera.",
      clear: "",
      use: "Yes, I'm ready",
    },
    record: "Record",
    asking: "Your browser is asking for your camera and microphone. Choose Allow.",
    fetching: "Your question is coming",
    on: "Recording",
    left: "left",
    finish: "Finish",
    watch: "Ready to send?",
    again: "Record again with a new question",
    upload: "Upload a video instead",
    retry: "Try again",
  },
  /** The same application on a laptop, by a private link. */
  link: {
    go: "Continue on a laptop",
    title: "Continue on a laptop",
    line: "Open this link there. Everything you've filled in comes with it.",
    name: "Your private link",
    copy: "Copy",
    copied: "Copied",
    share: "Share the link",
    email: "Email it to me",
    emailed: (to: string) => `Sent to ${to}`,
    days: "It works for seven days, or until you send your application. Keep it to yourself.",
    back: "Stay on this phone",
    here: "Everything from your phone is here.",
  },
  review: {
    title: "Does everything look right?",
    change: "Change",
    go: "Send my application",
    none: "Not answered",
    reading: "Reading lesson",
    math: "Math lesson",
    score: "SAT score report",
    resume: "Resume",
    name: "Name",
  },
  letter: {
    to: "To the team at Karman,",
    body: "I would like to teach the SAT with you. My resume and two lessons are inside.",
  },
  sent: {
    title: (first: string) => named("Your application is on its way", first),
    day: `You'll hear from us by ${SAMPLE_DAYS.hear}.`,
    go: "Back to the homepage",
  },
  back: {
    title: (first: string) => named("Welcome back", first),
    line: "Everything is where you left it.",
    go: "Carry on",
    fresh: "Start over",
  },
  errors: {
    first: "Type your first name.",
    last: "Type your last name.",
    email: "Type an email like name@example.com.",
    adult: "You need to be 18 or older to teach here.",
    country: "Choose your country.",
    phone:
      "Type your whole number. If it's from another country, start with + and that country's code.",
    state: "Choose your state.",
    hours: "Choose your hours.",
    times: "Tap at least one time.",
    starts: "Choose a date.",
    one: "Choose one.",
    long: "Write a few sentences.",
    score: "Add an image of your SAT score report.",
    scoreType: "That isn't an image. Upload a photo or a screenshot of your score report.",
    size: "That file is over 10 MB. Try a smaller one.",
    failed: "That didn't upload. Your file is fine.",
    resume: "Add your resume as a PDF.",
    resumeType: "That isn't a PDF. Save your resume as a PDF, then choose it.",
    video: "That video didn't open. Try another one, or press Record.",
    refused:
      "Your browser is blocking the camera or the microphone. Allow both for this site, then press Record again.",
    none: "We couldn't find a camera and a microphone on this device.",
    short: "That was very short. Record again and teach the whole question.",
    question:
      "Your question didn't arrive, so nothing was recorded. Check your connection and press Record again.",
  },
} as const;

/** The page behind the link in the email, stage by stage: only somebody who is invited on ever sees it. `through` is only for someone who goes on to the next round; `not` is for someone who
 *  does not, and it promises nothing. */
export const LATER = {
  wait: { title: (f: string) => named("We're reading your application", f), line: W.sent.day },
  call: {
    title: (f: string) => named("We'd love to see you teach", f),
    line: "A teaching call, live with the founder. Choose a time.",
    go: "Book it",
  },
  booked: {
    title: () => "Your teaching call is booked",
    line: "Live with the founder. The link to join is in your email.",
  },
  through: {
    title: (f: string) => named("We really enjoyed our time with you", f),
    line: "We'll reach out very shortly about the next round.",
    card: "There's also a $20 gift card in your email, a small thank-you for your time.",
  },
  not: {
    title: (f: string) => named("Thank you for your lessons", f),
    line: "We won't be going on to the next round together. We know how much work you put into this, and it was good to meet you.",
  },
  exam: {
    title: (f: string) => named("The next round is a full-length SAT", f),
    line: "You take it live with the founder. Afterward we'll send you $75 to thank you for your time.",
    before: "We don't share exam scores. We'll tell you our decision.",
    go: "Book it",
  },
  sat: {
    title: () => "Your exam is booked",
    line: "Live with the founder. The link to join is in your email.",
    before: "We don't share exam scores. We'll tell you our decision.",
  },
  done: {
    title: (f: string) => named("Thank you for giving us your day", f),
    line: `We'll email you our decision by ${SAMPLE_DAYS.decide}.`,
    card: "We've sent you $75 to thank you for your time.",
  },
} as const;
export const STAGES = ["wait", "call", "booked", "through", "not", "exam", "sat", "done"] as const;
export type Stage = (typeof STAGES)[number];
