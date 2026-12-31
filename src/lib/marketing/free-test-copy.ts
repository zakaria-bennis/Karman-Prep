// Every word on the free practice test page (/free-practice-test) and on the choice after sign-up
// (/onboarding/first-test). Apart from site-copy.ts because that file is at its size limit. Numbers come
// from the exam (src/lib/free-test/facts.ts). What may be said about the test, and what may not, is in
// prototypes/free-practice-test/README.md.
import { BREAK_MINUTES, hours, TEST_MINUTES, TEST_QUESTIONS } from "@/lib/free-test/facts";

export const FREE_TEST = {
  title: "Free SAT practice test, full length | Karman Prep",
  description: `Take a free full-length digital SAT practice test online: ${TEST_QUESTIONS} questions, timed like the SAT, with your score and the skills that cost you points.`,
  headline: "Take a free SAT practice test",
  text: "You'll see your true score and the skills that cost you the most points.",
  /** The two ways to begin, on two cards (founder, 2026-12-27). */
  tests: {
    full: {
      name: "SAT practice test",
      time: hours(TEST_MINUTES),
      what: `${TEST_QUESTIONS} questions, timed like the SAT`,
      button: "Take the practice test",
    },
    short: {
      name: "Level check",
      time: "About 30 minutes",
      what: "22 questions, an estimated score and a study plan",
      button: "Take the level check",
    },
  },
  parts: {
    headline: "What's in the test",
    text: "It has the same sections and the same timing as the digital SAT. In each section, how you do in Module 1 decides whether Module 2 is harder or easier.",
    sections: { reading: "Reading and Writing", math: "Math" },
    module: "Module",
    minutes: "min",
    questions: "questions",
    harder: "Harder",
    easier: "Easier",
    rest: `${BREAK_MINUTES} min break`,
  },
  report: {
    headline: "What you see after",
    text: "A score for each section, how you did in each part of the SAT, and how many points each skill is costing you.",
    label: "Score report",
    fix: "Skills to work on",
    colleges: "See the average SAT score at 168 colleges",
    missed: (points: number, n: number) => `${points} points, ${n} missed`,
    of: (right: number, all: number) => `${right} of ${all}`,
  },
  know: {
    headline: "Before you start",
    items: [
      ["Is it really free?", "Yes. You get one full-length test, and no payment is required."],
      [
        "How long does it take?",
        `${hours(TEST_MINUTES)}, plus a ${BREAK_MINUTES}-minute break in the middle. The clock keeps running if you leave, so pick a time when you can finish.`,
      ],
      [
        "Is it as hard as the SAT?",
        "It leans harder. We build it from tougher questions, so it finds the skills that are costing you points.",
      ],
      [
        "Can I use a calculator?",
        "Yes. A graphing calculator and the reference sheet are built into the Math section.",
      ],
      [
        "Is this an official SAT?",
        "No. It's Karman's own practice test, in the format of the digital SAT.",
      ],
      [
        "What if I only have 30 minutes?",
        "Take the level check instead. It has 22 questions, and it gives you an estimated score and a study plan.",
      ],
    ] as [string, string][],
  },
  /** Right after the account: which one first (founder, 2026-12-24). */
  choice: {
    say: "You're in. How much time do you have right now?",
    full: ["The full test", hours(TEST_MINUTES), "More accurate than the level check"],
    short: ["The level check", "About 30 minutes", "A quick estimate and your study plan"],
    busy: "One moment",
    /** Said while the one already chosen on the free test page opens. */
    opening: { full: "Opening your practice test", short: "Opening your level check" },
    /** A signed-in parent or tutor, who can't take it themselves. */
    notStudent: {
      parent: [
        "The test is for your student",
        "They take it in their own account, so the score and the study plan are theirs.",
      ],
      tutor: [
        "The test is for students",
        "A student takes it in their own account, so the score and the study plan are theirs.",
      ],
      portal: "Go to your portal",
    },
  },
} as const;
