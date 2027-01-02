// Every word of the application to teach (/teach) and of the page behind the applicant's emails (/teach/next). Part of the
// site's copy, in a file of its own because it runs in the browser: site-copy.ts would bring every word of every page.
// The amounts and the days come with the answer from the server (offer.ts, apply/store.ts). Nothing here says "a person"
// reads or decides, and nobody is named: the calls are "live with the founder" (founder, 2026-12-31).

const named = (before: string, first: string) => (first ? `${before}, ${first}` : before);

export const TEACH = {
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
    unsaved: "Your last answer isn't saved yet. We keep trying.",
    elsewhere:
      "This application was changed in another window. You're looking at the latest version.",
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
    uploadLine: "Teach one SAT question of your choice in it, in up to four minutes.",
    retry: "Try again",
    saved: "Your lesson is saved",
    savedLine: (time: string) =>
      `${time} long. It can be replaced until you send your application.`,
    play: "Play your lesson",
    pause: "Pause your lesson",
    camera: "Your camera",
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
    off: "Turn this link off",
    ended: "The link is off. It opens nothing now.",
    fresh: "Make a new link",
    making: "Making your link",
    back: "Stay on this phone",
    here: "Everything from your phone is here.",
  },
  review: {
    title: "Does everything look right?",
    change: "Change",
    go: "Send my application",
    sending: "Sending",
    waiting: (done: number) =>
      `Your files are still uploading, ${done}% done. Keep this page open and we'll send it when they're in.`,
    uploading: (done: number) => `Uploading, ${done}%`,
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
    day: (by: string) => `You'll hear from us by ${by}.`,
    go: "Back to the homepage",
    another: "Start a new application",
  },
  back: {
    title: (first: string) => named("Welcome back", first),
    line: "Everything is where you left it.",
    go: "Carry on",
    fresh: "Start over",
    sure: "Yes, delete what I filled in",
  },
  /** A link to a laptop that opens nothing. */
  closed: {
    used: {
      title: "This link was already opened",
      line: "A link works on one device. Make a new one on the phone you started on, and open it here.",
    },
    over: {
      title: "This link doesn't work anymore",
      line: "It has run out, or a newer one replaced it. Make a new one on the phone you started on, or start here.",
    },
    go: "Start an application here",
    opening: "Opening your application",
  },
  errors: {
    title: "That didn't go through",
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
    score: "Add an image of your SAT score report.",
    scoreType: "We can't open that one. Upload a photo or a screenshot of your score report.",
    size: "That file is over 10 MB. Try a smaller one.",
    failed: "That didn't upload. Your file is fine.",
    tries: "That's as many files as we can take here. Write to us and we'll help.",
    resume: "Add your resume as a PDF.",
    resumeType: "That isn't a PDF. Save your resume as a PDF, then choose it.",
    video: "That video didn't open. Try another one, or press Record.",
    refused:
      "Your browser is blocking the camera or the microphone. Allow both for this site, then press Record again.",
    none: "We couldn't find a camera and a microphone on this device.",
    busy: "Another app may be using your camera. Close it, then press Record again.",
    short: "That was very short. Record again and teach the whole question.",
    long: "That video is over four minutes. Choose a shorter one.",
    big: "That video is over 200 MB. Choose a smaller one, or press Record.",
    full: "This device ran out of room while it was recording. Free some space, then press Record again.",
    over: "You've recorded this lesson as many times as we can take.",
    reading: "Add your reading lesson.",
    math: "Add your math lesson.",
    offline: "You're offline. Everything is still here. Try again once you're back online.",
    many: "That's a lot at once. Wait a minute, then try again.",
    server: "That didn't go through. Everything is still here. Try again in a minute.",
    gone: "This application isn't open in this browser anymore. Reload the page.",
    question:
      "Your question didn't arrive, so nothing was recorded. Check your connection and press Record again.",
  },
} as const;

/** The page behind the link in the emails, stage by stage. `through` is only for someone who goes on to the next round;
 *  `not` is for someone who does not, and it promises nothing. */
export const NEXT = {
  wait: { title: (f: string) => named("We're reading your application", f) },
  call: {
    title: (f: string) => named("We'd love to see you teach", f),
    line: "A teaching call, live with the founder. Choose a time.",
    go: "Book it",
  },
  booked: {
    title: () => "Your teaching call is booked",
    line: "Live with the founder. The link to join is in your email.",
  },
  met: {
    title: (f: string) => named("Thank you for your time", f),
    line: "We'll email you about what comes next.",
  },
  through: {
    title: (f: string) => named("We really enjoyed our time with you", f),
    line: "We'll reach out very shortly about the next round.",
  },
  not: {
    title: (f: string) => named("Thank you for your lessons", f),
    line: "We won't be going on to the next round together. We know how much work you put into this, and we're grateful for it.",
    metLine:
      "We won't be going on to the next round together. We know how much work you put into this, and it was good to meet you.",
  },
  exam: {
    title: (f: string) => named("The next round is a full-length SAT", f),
    line: (usd: string) =>
      `You take it live with the founder. Afterward we'll send you ${usd} to thank you for your time.`,
    go: "Book it",
  },
  sat: {
    title: () => "Your exam is booked",
    line: "Live with the founder. The link to join is in your email.",
  },
  done: {
    title: (f: string) => named("Thank you for giving us your day", f),
    line: (by: string) => `We'll email you our decision by ${by}.`,
    soon: "We'll email you our decision.",
  },
  yes: {
    title: (f: string) => named("We'd like you to teach with us", f),
    line: "The link to set up your tutor account is in your email.",
  },
  scores: "We don't share exam scores. We'll tell you our decision.",
  callCard: (usd: string) =>
    `There's also a ${usd} gift card in your email, a small thank-you for your time.`,
  examCard: (usd: string) => `We've sent you ${usd} to thank you for your time.`,
  yourTime: (time: string) => `${time}, your time`,
  day: "Day",
  time: "Time",
  none: "None of our times are open anymore. Reply to our last email and we'll find one that works.",
  taken: "That time isn't open anymore. Choose another one.",
  closed: {
    title: "This link doesn't open anything",
    line: "Use the button in the newest email from us.",
  },
} as const;
