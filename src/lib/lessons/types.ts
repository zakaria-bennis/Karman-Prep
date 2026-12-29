// What is written for each skill's lesson beside its steps (steps.ts): the picture on its page, the strategy
// and its traps, the tip that goes with them, the questions at the lesson's end and the strategy quiz.
// One file per skill (src/lib/skills/ids72.ts), read through index.ts.
//
// Text ("Rich") uses the quiz engine's marks, so a question reads the same in a lesson as in a quiz:
//   $...$ math (KaTeX)   <u>...</u> underlined   <i>...</i> italic   ______ a blank
// and, in lessons only, **...** bold. Plain words for a tenth grader, American spelling.
import type { Figure } from "./figures";

/** Text with the marks above. */
export type Rich = string;

/** The quiz engine's subjects (src/data/curriculum/types.ts). */
export type Subject = "math" | "reading";

/** One strategy-quiz question (shared contract 5): the Quiz modes stream plays these with the
 *  compass, at the end of the lesson. At most five per skill. */
export interface StrategyQuestion {
  /** The question. */
  text: Rich;
  /** A short passage, notes or table text the question is about (Reading and Writing), shown above
   *  the question. Math questions put everything in `text`. */
  passage?: Rich;
  /** Four choices, A to D. */
  choices: Rich[];
  /** The right choice, 0 to 3. */
  right: number;
  /** Why the right choice is right, and why the tempting wrong one is wrong. */
  why: Rich;
  subject: Subject;
}

/** A question like the test's, tried alone at the end of the lesson. It counts for nothing (no coins, no
 *  level). A miss shows why, then the twin; the lesson goes on either way. */
export interface Try {
  text: Rich;
  passage?: Rich;
  choices: Rich[];
  right: number;
  why: Rich;
  /** A graph, table or other picture the question needs, drawn in code. */
  figure?: Figure;
  /** A near-identical question (the same steps, other numbers or words), shown after a miss. */
  twin: Omit<Try, "twin">;
}

/** A common trap: a wrong move students make, and how to dodge it. */
export interface Trap {
  /** Two to four words ("Too extreme"). */
  name: string;
  text: Rich;
}

/** What the strategy adds at its end: how to do it on the calculator (every Math skill), or a reading tip, only
 *  where it says something the strategy does not. */
export interface Tip {
  kind: "calculator" | "reading";
  /** Two to five words. */
  title: string;
  /** Short steps. */
  steps: Rich[];
  /** Calculator tips: the lines to type into the graphing calculator, in order (plain text). */
  type?: string[];
  /** When working by hand is faster, a line that says so. */
  note?: Rich;
}

/** The strategy the lesson teaches and the quiz practices. */
export interface Strategy {
  /** Two to four words ("Fraction of the circle"). */
  name: string;
  /** Its steps, each a short line. */
  steps: Rich[];
}

/** One skill's lesson, apart from its steps. Its name, section and domain come from SKILLS72 by `id`. */
export interface Lesson {
  /** The skill's ID in src/lib/skills/ids72.ts. */
  id: string;
  /** How to spot one: what the question usually says. */
  spot: Rich;
  /** The key rules or formulas, shown as chips. */
  rules?: Rich[];
  /** The picture on the skill's page, drawn in code. */
  figure: Figure;
  strategy: Strategy;
  /** Two questions like the test's, for the lesson's end. */
  tries: Try[];
  /** Two or three traps. */
  traps: Trap[];
  tip?: Tip;
  /** The strategy quiz, at most five questions, easy to harder. */
  quiz: StrategyQuestion[];
}
