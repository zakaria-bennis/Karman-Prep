import type { Shape } from "./tidy/shapes";

export type PenIndex = 1 | 2 | 3 | 4 | 5;
export type InkPoint = { x: number; y: number; p?: number };

/** What a stroke is attached to (spec: Pencil, Anchoring). */
export type InkAnchor =
  | { kind: "figure"; figureId: string }
  | { kind: "text"; blockId: string; charOffset: number }
  | { kind: "choice"; letter: string }
  | { kind: "block"; blockId: string };

/** How a student's writing is shown: as drawn, steadied and lined up, or as neat letters. */
export type InkLook = "written" | "tidied" | "neat";

/** `points` is always what the student drew. `shape` is what it was squared up to, in the same units;
 *  `keep` says the student took a clean-up back, so the stroke shows as drawn. */
export type InkStroke = {
  id: number;
  pen: PenIndex;
  anchor: InkAnchor;
  points: InkPoint[];
  shape?: Shape;
  keep?: boolean;
};
export type InkDocument = { strokes: InkStroke[] };

export type InkOp =
  | { kind: "add"; stroke: InkStroke }
  | { kind: "erase"; removed: InkStroke[] }
  | { kind: "clear"; removed: InkStroke[] }
  /** Puts strokes back; the inverse of erase and clear. */
  | { kind: "restore"; strokes: InkStroke[] };
