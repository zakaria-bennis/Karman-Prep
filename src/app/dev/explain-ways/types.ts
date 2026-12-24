// How a made-up question and its explanation are written down for /dev/explain-ways.
import type { WalkLine } from "@/components/learn/quiz-shell/explain/CalculatorWalk";
import type { LayoutSample } from "../explanation-layouts/sample";

/** A piece of the passage, the question or a choice. `id` lets a stop light it, color it or gray it out;
 *  the blank has no text. */
export type Piece = { id?: string; t: string; underline?: boolean } | { blank: true };

/** Cuts a text into pieces: "{id:words}" is a piece with a name, "{_id:words}" is underlined too. */
export const cut = (text: string): Piece[] =>
  text
    .split(/(\{\w+:[^}]+\})/)
    .filter(Boolean)
    .map((bit) => {
      const [, line, id, t] = bit.match(/^\{(_?)(\w+):([^}]+)\}$/) ?? [];
      return id ? { id, t, ...(line && { underline: true }) } : { t: bit };
    });

export type Tint = 1 | 2 | 3 | "no";

/** A bar of the graph: its series and its place along the bottom. */
export type Bar = `${"s1" | "s2"}:${number}`;

export type Stop = {
  say: string;
  /** A line of work; `say` is then the reason beside it. With {1:parts} in color, it brings its own \\( \\). */
  math?: string;
  lit?: string[];
  gray?: string[];
  /** Lit as right even while the rest shows what is wrong. */
  good?: string[];
  /** A word over a piece, or over the `blank`, that says what it is: "singular". */
  labels?: Record<string, string>;
  /** Pieces that belong together share a color: 1, 2 or 3, wherever they stand. "no" does not match. In
   *  what the step says, {1:these words} take the color too. */
  tint?: Record<string, Tint>;
  /** What stands in the blank now. `own` is the student's own word, before a choice goes in. */
  fill?: string;
  own?: boolean;
  bars?: Bar[];
  /** Rows of the table, from 0. */
  rows?: number[];
  /** Cells of the table that take a part's color, as "row:column" from 0; "good" is the true number. */
  cells?: Record<string, Tint | "good">;
  /** The figure as it stands at this stop. */
  figure?: number;
  /** What the step does, in a few words, before it is explained: "Rule out continuing". */
  lead?: string;
  /** The choices ruled out so far, by letter. */
  out?: string[];
  /** The class each choice belongs to, at the end of its row; here a choice can get its subclass. */
  classes?: Record<string, string>;
};

export type Lesson = {
  /** The one that "Try one like it" opens (only the grammar sample has one so far). */
  twin?: Lesson;
  name: string;
  sample: LayoutSample;
  /** The passage a paragraph at a time. */
  passage?: Piece[][];
  /** The second of two texts. */
  second?: Piece[][];
  /** The passage is a student's notes: every paragraph after the first is a bullet. */
  notes?: boolean;
  /** The question, and each choice, in pieces that can be colored. */
  stem?: Piece[];
  /** The end of the question, where the quiz puts what comes before it in the pane for the text. */
  ask?: Piece[];
  choices?: Record<string, Piece[]>;
  /** The class each choice belongs to (transitions), until a step says more. */
  classes?: Record<string, string>;
  /** Why each wrong choice is wrong, by its letter; `at` is what it lights. */
  wrong: Record<string, { say: string; at?: Omit<Stop, "say"> }>;
  stops: Stop[];
  next: string;
  /** Words that can be tapped for their meaning, in the choices and the passage. */
  meanings?: Record<string, string>;
  /** Typed by itself; a line can color the phrase of the question it comes from. */
  calculator?: (WalkLine & Pick<Stop, "tint">)[];
};

export const bare = (s: unknown, more?: Partial<LayoutSample>): LayoutSample => ({
  ...(s as LayoutSample),
  plain: "Explained on the question.",
  parts: undefined,
  ...more,
});
