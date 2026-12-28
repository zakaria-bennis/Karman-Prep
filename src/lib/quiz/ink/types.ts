import type { Shape } from "./shapes";

export type PenIndex = 1 | 2 | 3 | 4 | 5;
export type InkPoint = { x: number; y: number; p?: number };

/** What a stroke is attached to (spec: Pencil, Anchoring). */
export type InkAnchor =
  | { kind: "figure"; figureId: string }
  | { kind: "text"; blockId: string; charOffset: number }
  | { kind: "choice"; letter: string }
  | { kind: "block"; blockId: string };

/** `points` is what the student drew. `shape` is what they squared it up to by holding still, in the same
 *  units; `keep` says they took that back, so the stroke shows as drawn. */
export type InkStroke = {
  id: number;
  pen: PenIndex;
  anchor: InkAnchor;
  points: InkPoint[];
  shape?: Shape;
  keep?: boolean;
  /** How wide the pane was when it was drawn, so a narrower one can fit it (placeOf). */
  wide?: number;
};
export type InkDocument = { strokes: InkStroke[] };

export type InkOp =
  | { kind: "add"; stroke: InkStroke }
  | { kind: "erase"; removed: InkStroke[] }
  | { kind: "clear"; removed: InkStroke[] }
  /** Puts strokes back; the inverse of erase and clear. */
  | { kind: "restore"; strokes: InkStroke[] };
