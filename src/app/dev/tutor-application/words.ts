// Every word of the tutor application mockups (/dev/tutor-application). Not the live site's copy: when one of the two
// versions is chosen, the words move to src/lib/marketing/site-copy.ts.
// The three amounts are the founder's (2026-12-31). The two thank-yous are for time given live: only he sends them, one
// per person, after he has seen the person. Nothing is sent by itself, and nothing is given for the application.
import { SAMPLE_DAYS } from "./when";

export const RATE = "$30 to $60";
export type Subject = "Math" | "Reading and Writing";
export const SUBJECTS: readonly Subject[] = ["Math", "Reading and Writing"];

export const W = {
  open: {
    title: "Apply to teach at Karman",
    line: `${RATE} an hour, live and online. Applying takes about ten minutes.`,
    parts: [
      ["Application", "Today, on this page"],
      ["Teaching call", "Live with Zakaria"],
      ["Exam", "A full SAT, live"],
    ],
    go: "Start your page",
  },
  you: {
    title: "About you",
    name: "Full name",
    nameOnPage: "Your name",
    email: "Email",
    adult: "I am 18 or older",
    go: "Next: what you teach",
    tell: `${RATE} an hour. When a student doesn't show up, you're paid in full.`,
  },
  teach: {
    title: "What you teach",
    pick: "Math, Reading and Writing, or both",
    score: "Your best SAT score",
    scoreDrop: "Drop an image of your score report",
    scorePick: "Choose an image",
    scoreHint:
      "A photo or a screenshot, up to 10 MB. Only Karman sees it. It never goes on your page.",
    scoreIn: "Received.",
    resume: "Your resume",
    resumePick: "Choose a PDF",
    sending: "Uploading",
    replace: "Replace",
    go: "Next: teach one question",
    tell: "Karman shows you what each student missed before the session starts.",
  },
  record: {
    title: "Teach one question",
    ready:
      "Press record and an SAT question appears. You get a minute to read it, then up to two minutes to teach it.",
    clear: "We look for clear teaching, not a perfect take.",
    hidden: "Your question is under here",
    camera: "Your camera shows here",
    asking: "Your browser is asking for your camera and microphone. Choose Allow.",
    record: "Record",
    reading: "Read it",
    start: "Start teaching",
    teaching: "Teaching",
    finish: "Finish",
    again: "Record again with a new question",
    use: "Use this video",
    upload: "Upload a video instead",
    go: "Next: look it over",
  },
  review: {
    title: "Look it over",
    preview: "This is a preview. Only you and Karman can see it.",
    change: "Change",
    go: "Send my application",
  },
  sent: {
    title: (first: string) => `It's on its way${first ? `, ${first}` : ""}`,
    day: (d: string) => `You'll hear from us by ${d}.`,
    link: "Your private link",
    copy: "Copy",
    copied: "Copied",
    mailed: (e: string) => `We sent it to ${e} too.`,
    go: "See where you stand",
  },
  back: {
    title: (first: string) => `Welcome back${first ? `, ${first}` : ""}`,
    line: "Everything is where you left it.",
    go: "Carry on",
    fresh: "Start over",
  },
  page: {
    role: "SAT tutor",
    video: "Your lesson",
    lesson: "Next lesson",
    lessonOf: "Theo's next lesson",
    resume: "Resume",
    pay: "Pay",
    hour: "an hour",
    noShow: "Student doesn't show up: paid in full",
  },
  errors: {
    name: "Type your full name.",
    email: "Type an email like name@example.com.",
    adult: "You need to be 18 or older to teach here.",
    subjects: "Choose at least one.",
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
  },
} as const;

/** What a made-up student missed, by subject, in the names the portal gives its skills. */
export const MISSED: Record<Subject, readonly [string, string][]> = {
  Math: [
    ["Systems of linear equations", "4 of 6 missed"],
    ["Scatterplots", "3 of 5 missed"],
  ],
  "Reading and Writing": [
    ["Transitions: contrast", "5 of 7 missed"],
    ["Dangling modifiers", "3 of 4 missed"],
  ],
};

export const LATER = {
  parts: ["Application", "Teaching call", "Exam"],
  wait: {
    title: "We're reading your application",
    line: `A person at Karman watches your video. You'll hear from us by ${SAMPLE_DAYS.hear}.`,
  },
  call: {
    title: "You're through to the teaching call",
    line: "Live with Zakaria. You teach, he watches.",
    go: "Book it",
  },
  booked: { title: "Your teaching call is booked", line: "The link to join is in your email." },
  thanks: {
    title: "Thank you for teaching with us",
    line: "Zakaria sent you a gift card to thank you for your time.",
    card: "Gift card",
    amount: "$20",
    go: "Open your gift card",
  },
  exam: {
    title: "The last part is an SAT",
    line: "A full SAT, taken live with Zakaria. Afterward he sends you $75 to thank you for your time.",
    before: "We don't share exam scores. We'll tell you our decision.",
    go: "Book it",
  },
  sat: {
    title: "Your exam is booked",
    line: "The link to join is in your email. Zakaria is there the whole time.",
  },
  paid: {
    title: "Thank you for taking the exam",
    line: `Zakaria sent you $75 for your time. We'll email you our decision by ${SAMPLE_DAYS.decide}.`,
  },
} as const;
export type Stage = "wait" | "call" | "booked" | "thanks" | "exam" | "sat" | "paid";
export const STAGES: readonly Stage[] = ["wait", "call", "booked", "thanks", "exam", "sat", "paid"];
