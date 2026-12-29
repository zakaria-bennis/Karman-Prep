// A lesson is done, not read (founder, 2026-12-22): one short idea, then the student does something with
// it, sees at once what it did, then the next idea. A lesson is a few parts, each about one thing (a
// grammar rule, a move in the work); a part is a few steps; a step is one screen of the player
// (src/app/dashboard/student/_portal/lesson/).
//
// Nine kinds of step cover grammar, reading and math:
//   fill    a sentence or a line of math with one gap; the student drops the right tile in
//   place   a mark to carry to its place in the sentence
//   tap     find a word, or a piece, in a text; it is fixed, lifted out or marked
//   choose  one right answer of two to four
//   sort    cards, one at a time, into two trays
//   build   tiles put in order to make a sentence or an equation
//   work    a problem worked line by line; the student picks the next line
//   move    something to drag on a graph, a circle, a bar or a number line
//   try     a question like the test's: one answer, then the reason
//
// Text is Rich (types.ts). In the first eight a wrong try is never the end: it says what went wrong and
// the student goes again. Nothing is scored.
import type { Figure, PlaneItem } from "./figures";
import type { Rich, Try } from "./types";

interface Base {
  /** The idea, in one short sentence, or two. */
  say: Rich;
  /** What to do, when the idea does not already say it. */
  ask?: Rich;
  /** Shown once it is done: what it did, or why it works. */
  why: Rich;
}

export interface FillStep extends Base {
  do: "fill";
  /** Each text holds one `[]`, where the tile goes. After a period or question mark the next letter
   *  turns into a capital by itself. */
  text: Rich;
  /** "" is the tile for no mark at all. */
  tiles: Rich[];
  /** The right tile; several when each of them is right, and then the student tries every one. */
  right: number | number[];
  /** What to say after the first of several right tiles. */
  more?: Rich;
  /** What went wrong, for each tile (null for the right one). */
  no: (Rich | null)[];
  /** Values that make the line true with the right tile and false with the others (tests only read it). */
  at?: Record<string, number>;
}

export interface PlaceStep extends Base {
  do: "place";
  mark: string;
  /** `^` stands at every right place, straight after a word. */
  text: Rich;
  no: Rich;
}

export interface TapStep extends Base {
  do: "tap";
  /** `{...}` is what to tap. Every word can be tapped; when the text has ` / `, only the pieces between
   *  them can. */
  text: Rich;
  /** What the tap does: turns what is in the braces into `fix`, lifts the piece out so the rest closes up, or marks it. */
  then?: "fix" | "lift" | "mark";
  fix?: Rich;
  no: Rich;
}

export interface ChooseStep extends Base {
  do: "choose";
  /** The problem or the text it is about, when `say` is not enough. The answer lands in its blank. */
  text?: Rich;
  /** The answer is about the blank ("a good word"), so it does not land in it. */
  apart?: boolean;
  figure?: Figure;
  options: Rich[];
  right: number;
  no: (Rich | null)[];
  /** Values that make the right option true and the others false (tests only read it). */
  at?: Record<string, number>;
}

export interface SortStep extends Base {
  do: "sort";
  /** The text the cards are about, kept in sight above them. */
  text?: Rich;
  bins: [string, string];
  cards: { text: Rich; bin: 0 | 1; no: Rich }[];
}

export interface BuildStep extends Base {
  do: "build";
  text?: Rich;
  /** The tiles in the right order first, then any that do not belong. The player mixes them. */
  tiles: Rich[];
  /** How many of them make the answer. */
  use: number;
  /** Other orders that are right too, as indexes into `tiles`. */
  also?: number[][];
  no: Rich;
  at?: Record<string, number>;
}

export interface WorkLine {
  /** What to do on this line. */
  say: Rich;
  /** The line itself. */
  show: Rich;
  /** The lines a student might write instead. With these, the student picks. */
  wrong?: Rich[];
  /** What went wrong on each of them. */
  no?: Rich[];
}

export interface WorkStep extends Base {
  do: "work";
  text: Rich;
  figure?: Figure;
  lines: WorkLine[];
  /** Values that make every right line true and every wrong one false (tests only read it). */
  at?: Record<string, number>;
}

/** What moves, where it starts and where it belongs. */
export type Scene =
  /** A line y = mx + b, by its crossing on the y-axis and a second handle one step to the right. */
  | {
      kind: "line";
      x: [number, number];
      y: [number, number];
      from: [m: number, b: number];
      to: [m: number, b: number];
      /** Only one of the two moves. */
      only?: "m" | "b";
      draw?: PlaneItem[];
      /** How far the second handle stands from the first (default 1). */
      run?: number;
    }
  /** A point on the plane. Any of `to` will do. */
  | {
      kind: "point";
      x: [number, number];
      y: [number, number];
      from: [number, number];
      to: [number, number][];
      /** The point is the far corner of a square that starts at 0, and the square grows with it. */
      square?: boolean;
      draw?: PlaneItem[];
    }
  /** y = a(x - h)^2 + k, by its vertex. */
  | {
      kind: "parabola";
      x: [number, number];
      y: [number, number];
      a: number;
      from: [h: number, k: number];
      to: [h: number, k: number];
      draw?: PlaneItem[];
    }
  /** (x - h)^2 + (y - k)^2 = r^2, by its center and its edge. */
  | {
      kind: "circle";
      x: [number, number];
      y: [number, number];
      from: [h: number, k: number, r: number];
      to: [h: number, k: number, r: number];
    }
  /** A slice of a circle, by its angle. */
  | {
      kind: "slice";
      from: number;
      to: number;
      step: number;
      /** What the slice reads as: a share of the circle, or an angle in radians. */
      read: "share" | "radians";
      /** The whole circle's amount, so the slice's own amount shows too ("36π"). */
      whole?: { of: number; unit: string };
    }
  /** A bar filled by percent; `of` is the whole. */
  | { kind: "bar"; of: number; from: number; to: number; step: number; unit?: string }
  /** Dots over a number line; one of them moves, and the mean and the median follow. */
  | {
      kind: "dots";
      values: number[];
      /** The dot that moves, by its index. */
      dot: number;
      range: [number, number];
      to: number;
    }
  /** The edge of an inequality on a number line. */
  | {
      kind: "ray";
      range: [number, number];
      from: number;
      to: number;
      dir: "left" | "right";
      open: boolean;
      letter: string;
    }
  /** A line through a cloud of points. Close is enough. */
  | {
      kind: "fit";
      x: [number, number];
      y: [number, number];
      points: [number, number][];
      from: [m: number, b: number];
      to: [m: number, b: number];
      near: number;
    };

export interface MoveStep extends Base {
  do: "move";
  scene: Scene;
  /** A nudge after a few tries. */
  no: Rich;
}

/** A question like the test's, from the lesson's own file: a miss shows why, then `twin`. */
export interface TryStep {
  do: "try";
  q: Omit<Try, "twin">;
  twin?: Omit<Try, "twin">;
}

/** A step written by hand. */
export type GuidedStep =
  | FillStep
  | PlaceStep
  | TapStep
  | ChooseStep
  | SortStep
  | BuildStep
  | WorkStep
  | MoveStep;
export type Step = GuidedStep | TryStep;

/** One thing the lesson teaches: a grammar rule, a move in the work. */
export interface Part {
  /** Never changes once written: a student's progress points at it. */
  id: string;
  /** The rule in a few words, as it reads in the lesson's list. */
  title: string;
  steps: Step[];
}

/** A lesson as the player plays it. */
export interface Playable {
  /** A skill's ID, or a grammar lesson's ("grammar-1"). */
  id: string;
  name: string;
  parts: Part[];
  /** The skill whose strategy quiz comes at the end. */
  quizSkill: string;
}
