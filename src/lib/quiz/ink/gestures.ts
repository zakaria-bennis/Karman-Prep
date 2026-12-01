// What the pencil reads from a hand besides a stroke: which strokes an eraser has passed over,
// and a quick tap of two fingers, which takes back the last stroke (as drawing apps do).
import { segmentDistance } from "./erase";

type Pt = { x: number; y: number };

/** Whether two line segments cross. */
function crosses(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const side = (p: Pt, q: Pt, r: Pt) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = side(c, d, a);
  const d2 = side(c, d, b);
  const d3 = side(a, b, c);
  const d4 = side(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** The ids of the strokes an eraser of this radius touches anywhere along its path. The path is
 *  a line too, so a fast sweep never jumps over a stroke between two samples. */
export function strokesUnder(
  strokes: { id: number; points: Pt[] }[],
  path: Pt[],
  radius: number
): number[] {
  if (!path.length) return [];
  return strokes
    .filter((s) =>
      s.points.some((pt, i) => {
        const from = s.points[Math.max(0, i - 1)];
        return path.some((q, j) => {
          const prev = path[Math.max(0, j - 1)];
          return (
            segmentDistance(q, from, pt) <= radius ||
            segmentDistance(pt, prev, q) <= radius ||
            crosses(from, pt, prev, q)
          );
        });
      })
    )
    .map((s) => s.id);
}

export const TWO_FINGER_TAP_MS = 300;
export const TWO_FINGER_TAP_MOVE_PX = 12;

/** Two fingers down and up again, quickly and without sliding: undo. A slide of two fingers is
 *  a scroll, and a third finger is something else. */
export class TwoFingerTap {
  private start = new Map<number, Pt>();
  private began = 0;
  private live = false;
  private most = 0;
  down(id: number, x: number, y: number, t: number) {
    if (this.start.size === 0) {
      this.began = t;
      this.live = true;
      this.most = 0;
    }
    this.start.set(id, { x, y });
    this.most = Math.max(this.most, this.start.size);
    if (this.most > 2) this.live = false;
  }
  move(id: number, x: number, y: number) {
    const from = this.start.get(id);
    if (from && Math.hypot(x - from.x, y - from.y) > TWO_FINGER_TAP_MOVE_PX) this.live = false;
  }
  /** True when this lift ends a two-finger tap. */
  up(id: number, t: number): boolean {
    this.start.delete(id);
    if (this.start.size > 0) return false;
    const tap = this.live && this.most === 2 && t - this.began <= TWO_FINGER_TAP_MS;
    this.live = false;
    return tap;
  }
  cancel() {
    this.start.clear();
    this.live = false;
  }
}
