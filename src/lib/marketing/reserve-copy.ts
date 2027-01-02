// Every word on the Reserve a seat pages (/reserve and /reserve/welcome). Numbers come from offer.ts.
import {
  CONTACT,
  DEPOSIT_OPENS,
  FULL_OPENS,
  OPENS_NOW,
  GUARANTEE as G,
  MARCH_PROGRAM as MP,
  FREE_PLAN,
  PRO_PLAN,
  formatPrice,
} from "./offer";

const COHORT = `The ${MP.weeks}-week SAT cohort`;

export const RESERVE = {
  title: "Reserve a seat",
  /** The cohort's name wherever no single cohort is meant (the Program page's course listing too). */
  cohort: COHORT,
  /** Always on screen, so the total is never a surprise (docs/forms/form-rules.md, rule 16). */
  summary: `${COHORT}. ${formatPrice(MP.price)}, or ${formatPrice(MP.depositAmount)} today.`,
  /** "Step 2 of 5" */
  stepOf: "Step {n} of {total}",
  back: "Back",
  next: "Continue",
  optional: "optional",
  who: {
    headline: "Who is reserving the seat?",
    parent: "I'm a parent",
    student: "I'm the student",
  },
  email: {
    parent: { headline: "Where should we send the confirmation?", field: "Your email" },
    student: { headline: "What is your parent's email?", field: "Parent's email" },
  },
  names: {
    parent: {
      headline: "Who is the seat for?",
      student: "Your student's first name",
      gave: "A seat for {name}. Good choice.",
      parentHeadline: "What's your name and phone number?",
      name: "Your full name",
    },
    student: {
      headline: "Who is the seat for?",
      student: "Your first name",
      gave: "Nice to meet you, {name}.",
      parentHeadline: "What's your parent's name and phone number?",
      name: "Parent's full name",
    },
    phone: "Mobile phone",
    phoneHeadline: "What's your mobile number?",
  },
  /** No cohort's registration is open (founder's words, 2026-12-08, W1). "Book a call" is the words
   *  and the free call the site already links to (/call). */
  closed: {
    headline: "Registration is closed for now.",
    line: "Every cohort has closed its registration. Book a call and we'll see what we can do.",
    button: "Book a call",
    href: "/call",
  },
  /** Signed in with an account that has no email: a seat's receipt and class link are emailed. */
  noEmail: {
    headline: "Your account needs an email.",
    line: `We email your receipt and class details. Write to ${CONTACT.general} and we'll add yours.`,
    button: "Email us",
  },
  /** A student who holds a Cohort seat already, on the Cohort or waiting for it to open. */
  have: {
    headline: "You already have a seat",
    line: "Your Cohort seat is on this account, so there's nothing more to reserve.",
    button: "Open Karman",
    href: "/dashboard/student",
  },
  /** In place of the payment, to a parent: the student they named has a seat already. */
  haveOne: {
    parent: {
      headline: "{name} already has a seat",
      line: "{name} already has a Cohort seat, so there's nothing to pay here. Is this for another student with the same name? Add the first letter of their last name.",
      button: "Open Karman",
      href: "/dashboard/parent",
    },
    /** On the seat's own link, signed in or not. */
    byLink: {
      headline: "{name} already has a seat",
      line: "{name} already has a Cohort seat, so there's nothing to pay here.",
      button: "Open Karman",
      href: "/dashboard/parent",
    },
  },
  /** A seat paid from a bank, whose money has not arrived. */
  paying: {
    headline: "Your payment is on its way",
    line: "Your bank is still sending the money for your seat. It takes a few business days, and we'll email you when it arrives. Don't pay again.",
    button: "Open Karman",
    href: "/dashboard/student",
    /** To a parent, over the form: they may be here for another child. {name} is the first one's. */
    parent:
      "Your bank is still sending the money for {name}'s seat, so don't pay for it again. Go on only for another student.",
  },
  /** Signed in as a tutor or a school's teacher. */
  staff: {
    headline: "This is a tutor or teacher account",
    line: "A seat belongs to a student, so it can't be reserved from here. Sign out, then sign in as the student or a parent.",
    button: "Open Karman",
    href: "/dashboard",
  },
  /** On the payment page, to a student: the payment goes to the parent's email they gave. {email} is it. */
  toParent: {
    button: "Send this to my parent",
    sent: "Sent to {email}. They can pay from the link.",
    failed: "That didn't send. Try again in a minute.",
    many: "You've sent it a few times today. Try again tomorrow.",
  },
  /** Private hours come first (founder, 2026-12-29): shown in place of the form or the payment to a student
   *  who still has some, and to a parent reserving for one. {hours} is "4 private hours" (many, one, half,
   *  underOne), {name} the student's first name. */
  hoursFirst: {
    many: "{n} private hours",
    one: "1 private hour",
    half: "half an hour of private tutoring",
    underOne: "less than an hour of private tutoring",
    itIs: "it's",
    theyAre: "they're",
    student: {
      headline: "Use your private hours first",
      free: "You have {hours} left. Book and finish them in your Schedule, then come back to reserve a cohort seat.",
      some: "You have {hours} left, {booked} already booked. Book and finish them in your Schedule, then come back to reserve a cohort seat.",
      booked:
        "You have {hours} left, already booked in your Schedule. Once {them} done, come back to reserve a cohort seat.",
      short:
        "You have {hours} left, which is too short for a session. Email us and we'll sort it out with you.",
    },
    parent: {
      headline: "Use {name}'s private hours first",
      free: "{name} has {hours} left. Book and finish them in the Schedule, then come back to reserve {name}'s cohort seat.",
      some: "{name} has {hours} left, {booked} already booked. Book and finish them in the Schedule, then come back to reserve {name}'s cohort seat.",
      booked:
        "{name} has {hours} left, already booked in the Schedule. Once {them} done, come back to reserve {name}'s cohort seat.",
      short:
        "{name} has {hours} left, which is too short for a session. Email us and we'll sort it out with you.",
    },
    button: "Open the Schedule",
    studentHref: "/dashboard/student?page=schedule",
    email: { button: "Email us", href: `mailto:${CONTACT.general}` },
    /** A parent who came by the seat's own link, and is not told how many hours. */
    byLink: {
      headline: "Private hours come first",
      line: "{name} still has private hours to use. Once they're done, this seat can be paid for.",
      button: "Email us",
      href: `mailto:${CONTACT.general}`,
    },
  },
  score: {
    headline: "Which SAT is the goal?",
    notSure: "Not sure yet",
  },
  pay: {
    headline: "How would you like to pay?",
    full: "Pay in full",
    fullPrice: formatPrice(MP.price),
    fullNote: `One payment, and everything in ${PRO_PLAN.name} opens ${FULL_OPENS.before}, ${OPENS_NOW}. Financing available.`,
    parts: "Deposit, then three payments",
    partsPrice: `${formatPrice(MP.depositAmount)} today`,
    partsNote: `Then ${MP.installments.count} payments of ${formatPrice(MP.installments.amount)}, every two weeks, starting on the first class day. Everything in ${PRO_PLAN.name} opens ${DEPOSIT_OPENS.before}, ${OPENS_NOW}. The total is the same: ${formatPrice(MP.price)}.`,
    sending: "Opening payment",
    /** Which cohort is being paid for, above the two ways to pay: by its SAT and its start week, as on
     *  Pricing, since the May SAT's cohort starts in March. */
    chosen: "The {sat} SAT. Classes start {starts}.",
    /** Above it, for a parent: whose seat it is. An unfinished one is opened again on this step. */
    seatFor: "{name}'s seat.",
    chosenOpen: "SAT date not decided yet.",
    change: "Change",
    promise: `Covered by the guarantee: up to +${G.bands[0].cohort} points, or your money back.`,
  },
  /** Our own payment page (/reserve/pay). {name} is the student's first name. */
  payPage: {
    title: "{name}'s seat",
    what: `The ${MP.weeks}-week cohort for the {sat} SAT`,
    whatOpen: `The ${MP.weeks}-week SAT cohort`,
    /** The breakdown. No tax line: none is charged. */
    deposit: "Deposit",
    later: "Then {count} automatic payments, {days}",
    each: "{each} each",
    total: "Total today",
    subtotal: "Subtotal",
    /** Between the one-tap buttons and the rest of the form. */
    or: "Or",
    contact: "Contact information",
    email: "Email",
    /** Said to be needed before it is asked for (2027-01-01). */
    phone: "Mobile phone (required)",
    method: "Payment method",
    /** A promotion code, on the bill. {percent} is "50"; {amount} {per} is "$99 a month". */
    code: {
      add: "Add promotion code",
      field: "Promotion code",
      apply: "Apply",
      remove: "Remove the code {code}",
      off: "{percent}% off",
      bad: "That code didn't work. Check it and try again.",
      then: "Then {amount} {per}.",
      /** A code for some months of a renewing plan, before the line saying what it renews for. */
      lasts: "Your code lasts {months} months.",
    },
    /** The ways whose button says "Continue with ...", because they finish on their own screen. */
    ways: {
      klarna: "Klarna",
      affirm: "Affirm",
      cashapp: "Cash App Pay",
      amazon_pay: "Amazon Pay",
    },
    pay: "Pay {amount}",
    payBank: "Pay {amount} from your bank",
    payWith: "Continue with {way}",
    paying: "Paying",
    loading: "Loading payment",
    again: "Try again",
    errors: {
      /** An ad blocker is the usual reason. `again` is the button under it. */
      load: `Payment didn't load. If you use an ad blocker, turn it off for this page and try again. Still stuck? Email ${CONTACT.general}.`,
      pay: "That payment didn't go through. Try again, or pay another way.",
      /** Karman could not be asked before charging: nothing was sent to Stripe. */
      unasked:
        "We couldn't reach Karman, so nothing was charged. Check your connection and try again.",
      /** Pay pressed on a page that was out of date; the line above the payment follows. */
      unpaid: "Nothing was charged.",
      /** Pay pressed on a second phone or tab, after the first went through. */
      twice: "This was already paid on another page. You weren't charged again.",
      price: "The price here is now {amount}.",
      what: "This page is now for: {what}.",
      changed:
        "Nothing was charged. Something changed after you opened this page, so read it again first.",
    },
    /** Pay was pressed a while ago and no answer has come: it may have been charged, so never "try again". */
    slow: "Still waiting for an answer. Check your connection, and keep this page open. Don't pay again on another page.",
    /** Under the pay button. {terms} and {privacy} are the two links; a free trial pays nothing today. */
    agree: {
      pay: "By paying, you agree to the {terms} and {privacy}.",
      trial: "By starting, you agree to the {terms} and {privacy}.",
    },
    /** Stripe could not be asked about this payment, often just after it was made: never sent back
     *  to buy again. */
    trouble: {
      title: "We couldn't check your payment.",
      line: `If you just paid, don't pay again. Check again in a minute, or email ${CONTACT.billing} and we'll look it up.`,
      again: "Check again",
    },
    /** The moment the payment is made (Paid.tsx). {name} is the student's first name. */
    /** Back on the payment page after a bank payment that failed (founder, 2026-11-29). */
    bankFailed:
      "Your bank payment didn't go through, so nothing was charged. Choose a way to pay again.",
    paid: {
      title: "Paid. {name}'s seat is reserved.",
      /** Pro paid on the same screen (/checkout/pay): first the congratulation, then the
       *  plan's own line (founder, 2026-11-26 and 2026-11-28). */
      planCheer: "Congratulations. That's a real step toward conquering the SAT.",
      planLine: "You're on the way to becoming an SAT Pro!",
      /** The plan paid from a bank: on from today, while the bank sends the payment. */
      planClearingText: "Your bank is sending the payment. It takes a few business days to arrive.",
      amount: "Paid today",
      reference: "Reference",
      sent: "The details are on their way to {email}.",
      button: "Get started",
      /** A bank payment: accepted, and a few working days from arriving. */
      clearingTitle: "{name}'s seat is held.",
      clearingText:
        "Your bank is sending the payment. It takes a few business days to arrive. We email {email} the moment it does, with the link to get started.",
    },
  },
  errors: {
    email: "Enter an email address, like name@example.com.",
    name: "Enter a name, using letters only.",
    noName: "The name is missing. Please add it.",
    /** The server would not save the student's name (src/lib/moderation/names.ts), by who is filling it in. */
    realName: {
      student: "Please use your real first name.",
      parent: "Please use the student's real first name.",
    },
    phone: "Enter all 10 digits.",
    closed: "Registration for that date just closed. Choose another SAT date.",
    role: "This account is a student's, so it can't reserve as a parent. Choose \"I'm the student\", or sign in with your own account.",
    server:
      "That didn't go through. Check your connection and try again, or email hello@karmanprep.com.",
  },
  /** Right after payment: Karman the fox asks the few things that get the student started, as a flight
   *  over the landscape (RegistrationFlight.tsx). {name} is the student's first name. */
  start: {
    hello:
      "The seat is reserved. I'm Karman. {count} quick questions and {name} is ready for day one.",
    /** How many questions are asked, as a word: fewer when the scores are already known. */
    counts: { 3: "Three", 4: "Four", 5: "Five" } as Record<number, string>,
    helloButton: "Get started",
    score: {
      say: "Where is {name} taking off from?",
      headline: "Latest SAT score",
      field: "SAT score",
      none: "No SAT yet",
      noneNote:
        "No problem. Before the first class, {name} takes a first full-length test with us.",
    },
    goal: {
      say: "And where do we land?",
      headline: "The score {name} is aiming for",
      field: "Goal score",
    },
    gap: `From {from} to {to}. That's {gap} points, with ${MP.weeks} weeks, ${MP.totalClasses} live classes and ${MP.fullLengthTests} practice tests to get there.`,
    gapNoStart: `A {to}. Good place to land. ${MP.weeks} weeks, ${MP.totalClasses} live classes and ${MP.fullLengthTests} practice tests to get there.`,
    hardest: {
      say: "This tells the tutor where to start.",
      headline: "What feels hardest right now?",
      options: {
        math: "Math",
        reading: "Reading and Writing",
        both: "Both about the same",
        timing: "Running out of time",
      },
    },
    times: {
      say: "Pick every time that could work. We place the class from these.",
      headline: "When can {name} make live classes?",
      options: {
        "weekday-evenings": "Weekday evenings",
        saturday: "Saturdays",
        sunday: "Sundays",
      },
    },
    note: {
      say: "Last one, and it's optional.",
      headline: "Anything the tutor should know?",
      field: "A sport season, a learning difference, a big week",
    },
    next: "Continue",
    fixScores: "Change the scores",
    finish: "Finish",
    saving: "Saving",
    errors: {
      score: "Enter a score from 400 to 1600 that ends in 0.",
      times: "Pick at least one time.",
      server: "That didn't save. Check your connection and try again.",
      student: "These are saved already. To change them, sign in as the student.",
    },
    /** The last step, under the score report or the placement exam (score-reports/copy.ts): the
     *  accounts and what happens after. {name} is the student's first name. */
    last: {
      studentTitle: "{name}'s own link",
      studentText:
        "It opens {name}'s account with this seat attached. It works once, for one account only.",
      share: "Send {name} the link",
      copied: "Link copied",
      mine: "Create my account",
      mineOpen: "Open my portal",
      mineTitle: "Your seat is waiting.",
      mineText: "Your account opens the full platform today, with this seat attached.",
      /** A seat that opens later (plans/cohort-opening.ts). {opens} is "on February 15, two
       *  weeks before the first class", or "two weeks before the first class" with no date yet. */
      mineTextLater: {
        free: `This seat is attached to your account. Start on the ${FREE_PLAN.name} plan today, and everything in ${PRO_PLAN.name} opens {opens}.`,
        pro: `This seat is attached to your account. It has everything in ${PRO_PLAN.name} today, and your Cohort opens {opens}.`,
        unknown: `This seat is attached to your account. Everything in ${PRO_PLAN.name} opens {opens}.`,
      },
      shareText: "Here's your link to set up your Karman account. It only works once:",
      parentTitle: "Your parent portal",
      parentText:
        "Attendance, homework, practice test scores and where the guarantee stands. You make your own sign-in, and a second parent can be added.",
      /** The parent reserved with their own account, so there is no sign-in to make. */
      parentTextMine:
        "Attendance, homework, practice test scores and where the guarantee stands. A second parent can be added.",
      parentButton: "Open my parent portal",
      then: "What happens after",
      steps: [
        ["Today", "{name}'s account opens the full platform, before the first class."],
        [
          "Once the class is formed",
          "We place {name} with others at the same score, at an hour from the times you picked, and send the schedule.",
        ],
      ] as [string, string][],
      /** In place of the first step, for a seat that opens later: by the plan the student has now
       *  (reserve/ends-line.ts seatStudentPlan). */
      stepLater: {
        free: `{name}'s account starts on the ${FREE_PLAN.name} plan. Everything in ${PRO_PLAN.name} opens {opens}.`,
        pro: `{name}'s account has everything in ${PRO_PLAN.name} today. The Cohort opens {opens}.`,
        unknown: `{name}'s account can start today. Everything in ${PRO_PLAN.name} opens {opens}.`,
      },
      help: "Questions? Email hello@karmanprep.com.",
    },
  },
  /** A seat's own link that didn't open (/join/seat): why, and what to do. Also said for a parent's link. */
  link: {
    portal: "Go to your portal",
    again: "Try again",
    parent: [
      "This link is for your student",
      "You're signed in to a parent account. Your student opens the link on their own phone or computer, and the seat goes on their own account.",
    ],
    taken: [
      "This link was already used",
      `It opens on one account only. If that account is yours, sign in to it. If it isn't, write to ${CONTACT.support}.`,
    ],
    "other-name": [
      "This is {name}'s seat",
      "The account you're signed in to has another name. The seat goes on one account and stays there. If you aren't {name}, sign out first, and {name} opens the link with their own account.",
    ],
    sure: "I'm {name}, add my seat",
    "has-seat": [
      "This account already has a Cohort seat",
      `So this one wasn't added to it, and it's still open. If it's for a brother or a sister, they open the link with their own account. If it's a second seat for you, write to ${CONTACT.billing}.`,
    ],
    full: [
      "This link was already used",
      `It opens for two parents, and two have used it. If one of those accounts is yours, sign in to it. If neither is, write to ${CONTACT.support}.`,
    ],
    "not-a-parent": [
      "This link is for a parent",
      "You're signed in to an account that isn't a parent's. A parent opens the link on their own phone or computer and makes their own account.",
    ],
    unpaid: [
      "This seat isn't open",
      `We don't have a payment for it. A payment from a bank takes a few business days to arrive. If yours did go through, write to ${CONTACT.support}.`,
    ],
    missing: [
      "This link doesn't work",
      `Open it again from the email we sent you, or write to ${CONTACT.support}.`,
    ],
    error: ["That didn't work on our side", "Try again in a minute."],
  } satisfies Record<string, string | [string, string]>,
  welcome: {
    lostTitle: "We can't find that reservation.",
    lostText: "Open the link from your confirmation email, or email hello@karmanprep.com.",
    lostButton: "Reserve a seat",
    claimed: "The student's account is set up. Sign in to start.",
    signIn: "Sign in",
  },
} as const;
