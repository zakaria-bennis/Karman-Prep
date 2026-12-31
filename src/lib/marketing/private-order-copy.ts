/*
 * Every word on the way from "I'd like Private" to a tutor: the student's part of the payment page, the page a
 * family opens from the founder's link, picking the call, and what the portals say while a tutor is found.
 * The emails' words are in src/lib/mail/private.ts. Lines marked "his" are the founder's own (2026-12-30).
 */
export const PRIVATE_ORDER = {
  /** The student's part of the payment page. */
  who: {
    title: "Your student", // his
    whose: { student: "My student", self: "Me" },
    ask: "Who is it for?",
    name: "Name",
    email: "Email",
    errors: {
      name: "Enter your student's name.",
      email: "Enter your student's email.",
      "own-email": "Enter your student's own email, not yours.",
      "cant-add": "We can't add Private hours for this email. Check it, or write to us.",
      cohort: "Cohort students can't buy Private hours.",
      "sat-date": "Your SAT date has passed. Set a new one, then buy hours.",
    },
  },
  /** Inside the line about a Pro plan this ends ("Maya's Pro plan ends ..., so you won't be billed for it again"). */
  ends: {
    self: "once you pay for hours of your own",
    asked: "once {name} takes these hours, and we ask {name} first",
    joining: "once you take these hours",
  },
  /** The page the founder's link opens. */
  family: {
    title: "The {family} family",
    titleAlone: "Your private tutoring",
    what: "{hours} of private tutoring",
    for: "For {names}",
    first: "First session {day}, at {time}",
    off: "{percent}% off",
    offAmount: "Discount",
    over: "This link has ended",
    overLine: "Write to us and we'll send a new one.",
    cohort: "These hours can't be added yet",
    cohortLine: "A student here holds a Cohort seat. Write to us and we'll sort it out.",
    payer: "Sign in as the parent who paid",
    payerLine: "Use the account with {email}.",
  },
  /** Once it is paid. */
  paid: {
    cheer: "You did it!",
    line: "We'll match your student with a tutor",
    lineMany: "We'll match your students with a tutor",
    lineSelf: "We'll match you with a tutor",
    clearing: "Your bank is sending the payment. We'll email you when it arrives.",
  },
  /** Picking the call after paying. */
  call: {
    badge: "{plan} is paid",
    title: "Pick a time for your call", // his
    later: "Do this later",
  },
  /** On the student's Homework and the parent's Home until there is a tutor. */
  wait: {
    title: "Matching you with a tutor", // his
    you: "We'll shoot you a quick call on {day}, at {time}.", // his
    parent: "We'll shoot your parent a quick call on {day}, at {time}.", // his
    pick: "Pick a time for your call", // his
    change: "Move or cancel",
    first: "Your first session is on {day}, at {time}.",
    firstOf: "{name}'s first session is on {day}, at {time}.",
  },
  /** In the email about hours bought for an account, while it has no tutor. */
  next: { pick: "Next, pick a time for your call.", button: "Pick a time" },
  /** The page a student's invitation opens. */
  join: {
    title: "{payer} got you a tutor",
    titleAlone: "Your tutoring is waiting",
    line: "{hours} of private tutoring, one-on-one.",
    go: "Get started",
    gone: "This link doesn't work",
    goneLine: "Ask your parent to send it again.",
    why: {
      taken: "These hours are already on another account.",
      unpaid: "This payment didn't go through or was refunded. Ask your parent.",
      "not-a-student": "This is a parent or tutor account. Sign in with your student account.",
      cohort: "You hold a Cohort seat, so these hours can't be added yet. We've been told.",
      server: "That didn't go through. Try again in a minute.",
    },
  },
  /** A student who has not joined, on the parent's portal. */
  seat: {
    title: "{name}'s hours",
    waiting: "Paid. We emailed {name} their invitation. You can send the link yourself, too.",
  },
} as const;

export const hoursWords = (n: number) => `${n} ${n === 1 ? "hour" : "hours"}`;
/** "Maya", "Maya and Leo", "Maya, Leo and Ana". */
export const namesOf = (names: readonly string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";
