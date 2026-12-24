// The short glide from what was drawn to its clean-up, so writing settles into place and never jumps.
import { dist, resample, type Pt } from "./geometry";

export const GLIDE_MS = 210;
type Move = { from: Pt[][] | null; to: Pt[][]; end: Pt[][]; at: number };

const same = (a: Pt[][], b: Pt[][]) =>
  a.length === b.length &&
  a.every(
    (s, i) =>
      s === b[i] ||
      (s.length === b[i].length &&
        s.every((p, k) => Math.abs(p.x - b[i][k].x) + Math.abs(p.y - b[i][k].y) < 0.4))
  );

const count = (s: Pt[]) => Math.max(s.length, 48);

/** The old lines laid against the new, point for point and the same way round. */
function against(from: Pt[][], to: Pt[][]): Pt[][] | null {
  if (from.length !== to.length || from.some((s) => !s.length)) return null;
  return to.map((t, i) => {
    if (t.length < 2) return t;
    const a = resample(from[i], count(t));
    const [f, l, F, L] = [a[0], a.at(-1)!, t[0], t.at(-1)!];
    return dist(f, F) + dist(l, L) <= dist(f, L) + dist(l, F) ? a : a.reverse();
  });
}

export class Glide {
  private moves = new Map<number, Move>();
  private until = 0;

  /** New places for every stroke. `still`: take them at once (the page moved, or motion is off). */
  aim(paths: ReadonlyMap<number, Pt[][]>, now: number, still: boolean): void {
    const next = new Map<number, Move>();
    for (const [id, end] of paths) {
      const was = this.moves.has(id) ? this.now(id, now) : null;
      const from = still || !was || same(was, end) ? null : against(was, end);
      const to = from ? end.map((s) => (s.length < 2 ? s : resample(s, count(s)))) : end;
      next.set(id, { from, to, end, at: now });
      if (from) this.until = now + GLIDE_MS;
    }
    this.moves = next;
  }

  now(id: number, now: number): Pt[][] {
    const m = this.moves.get(id);
    if (!m) return [];
    const t = (now - m.at) / GLIDE_MS;
    if (!m.from || t >= 1) return m.end;
    const e = 1 - (1 - Math.max(0, t)) ** 4;
    const from = m.from;
    return m.to.map((s, i) =>
      s.map((p, j) => {
        const a = from[i][j] ?? p;
        return { x: a.x + (p.x - a.x) * e, y: a.y + (p.y - a.y) * e };
      })
    );
  }

  moving(now: number): boolean {
    return now < this.until;
  }
}
