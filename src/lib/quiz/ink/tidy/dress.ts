// How the ink on one pane should look: every stroke as drawn, or cleaned up. What the student drew is
// never changed; this only says what to paint for it.
import type { InkLook } from "../types";
import type { Pt } from "./geometry";
import { compose } from "./rows";
import { drawn, type Shape } from "./shapes";

/** How tall writing is taken to be before there is any to measure, in pixels. */
export const FIRST_EM = 44;

export type Placed = { id: number; points: Pt[]; shape?: Shape; keep?: boolean };
export type Dressed = {
  paths: Map<number, Pt[][]>;
  /** The strokes that make up the same letter as this one (itself included). */
  letterOf(id: number): number[];
  /** Strokes shown as something the student did not draw: a neat letter, or a squared-up shape. */
  replaced: Map<number, number[]>;
  /** How tall the student's writing is here. */
  em: number;
};

/** `held`: strokes of a letter still being written. They wait until the pen rests. */
export function dress(
  strokes: Placed[],
  look: InkLook,
  em: number,
  held: ReadonlySet<number>
): Dressed {
  const paths = new Map<number, Pt[][]>();
  const replaced = new Map<number, number[]>();
  const writing: Placed[] = [];
  for (const s of strokes) {
    if (look === "written" || held.has(s.id)) paths.set(s.id, [s.points]);
    else if (s.shape) {
      paths.set(s.id, s.keep ? [s.points] : drawn(s.shape));
      if (!s.keep) replaced.set(s.id, [s.id]);
    } else writing.push(s);
  }
  const done = compose(
    writing.map((s) => ({ id: s.id, raw: s.points, keep: s.keep })),
    look,
    em
  );
  for (const [id, p] of done.out) paths.set(id, p);
  for (const set of done.changed) for (const id of set) replaced.set(id, set);
  const letter = new Map(done.sets.flatMap((set) => set.map((id) => [id, set] as const)));
  return {
    paths,
    letterOf: (id) => letter.get(id) ?? [id],
    replaced,
    em: Math.max(22, Math.min(110, done.em)),
  };
}
