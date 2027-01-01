// Every word of the tutor application mockup (/dev/tutor-application). Not the live site's copy: once the founder says yes,
// the words move to src/lib/marketing/site-copy.ts.
// The three amounts are his (2026-12-31). The two thank-yous are for time given live: only he sends them, one per person,
// after he has met the applicant. Nothing is sent by itself, and nothing is given for the application.
import { SAMPLE_DAYS } from "./when";

const named = (before: string, first: string) => (first ? `${before}, ${first}` : before);

export const W = {
  open: {
    title: "Teach the SAT at Karman",
    line: "$30 to $60 an hour, live and online. If a student doesn't show up, you're paid in full.",
    next: "Applying takes about ten minutes. After it come a teaching call, live with the founder, and a full-length SAT.",
    go: "Begin",
  },
  you: {
    title: "Let's start with you",
    name: "Full name",
    email: "Email",
    adult: "I am 18 or older",
    go: "Continue",
  },
  files: {
    title: (first: string) => named("Good to meet you", first),
    score: "Your best SAT score",
    scoreHint: "A photo or screenshot of your score report",
    resume: "Your resume",
    resumeHint: "A PDF",
    sending: "Uploading",
    replace: "Replace",
    private: "Only Karman sees these.",
    go: "Continue",
  },
  video: {
    title: "Teach us one question",
    line: "Press Record and a hard SAT question appears. Read it, then teach it to the camera as if a student were with you. One take, up to four minutes.",
    clear: "We look for clear teaching, not a perfect take.",
    record: "Record",
    asking: "Your browser is asking for your camera and microphone. Choose Allow.",
    fetching: "Your question is coming",
    on: "Recording",
    finish: "Finish",
    watch: "Here's your lesson",
    use: "Use this video",
    again: "Record again with a new question",
    upload: "Upload a video instead",
    retry: "Try again",
  },
  review: {
    title: (first: string) => named("Ready when you are", first),
    change: "Change",
    go: "Send my application",
  },
  letter: {
    to: "Dear Karman,",
    body: "I would like to teach the SAT with you. My best score, my resume and one lesson are inside.",
  },
  sent: {
    title: (first: string) => named("Your application is on its way", first),
    day: `You'll hear from us by ${SAMPLE_DAYS.hear}.`,
    go: "Open your private link",
  },
  back: {
    title: (first: string) => named("Welcome back", first),
    line: "Everything is where you left it.",
    go: "Carry on",
    fresh: "Start over",
  },
  errors: {
    name: "Type your full name.",
    email: "Type an email like name@example.com.",
    adult: "You need to be 18 or older to teach here.",
    score: "Add an image of your best SAT score report.",
    scoreType: "That isn't an image. Upload a photo or a screenshot of your score report.",
    size: "That file is over 10 MB. Try a smaller one.",
    failed: "That didn't upload. Your file is fine.",
    resume: "Add your resume as a PDF.",
    resumeType: "That isn't a PDF. Save your resume as a PDF, then choose it.",
    video: "Record your video, then press Use this video.",
    refused:
      "Your browser is blocking the camera or the microphone. Allow both for this site, then press Record again.",
    none: "We couldn't find a camera and a microphone on this device.",
    short: "That was very short. Record again and teach the whole question.",
    question:
      "Your question didn't arrive, so nothing was recorded. Check your connection and press Record again.",
  },
} as const;

/** The private link, stage by stage. `through` is only for someone who goes on to the next round; `not` is for someone who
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
    title: (f: string) => named("Thank you for your lesson", f),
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
