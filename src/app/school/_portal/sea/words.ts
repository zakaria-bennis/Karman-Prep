// Where the words of the class's sea stand, at any height of the water from 0% to 100%: the big number on the
// water, or just under it when there is no room above; the old level's words beside its line. Pure.
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** What the words take, so the line goes round them and the animals keep off them. */
export interface Words {
  num: Box;
  say: Box;
  /** The old level's words; null when there is none. */
  was: Box | null;
  /** How much of the lower line is on the screen, 0 to 1. */
  said: number;
}

/** The panel, and the sizes of its words: `num` and `say` where they stand across it. */
export interface Panel {
  h: number;
  from: number | null;
  now: number;
  num: Omit<Box, "y">;
  say: Box;
  was: Omit<Box, "y">;
}

const EDGE = 8;
/** Room for the wave that comes with the move. */
const WAVE = 26;

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const over = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** The top of the number while the water stands at `y`. `moved`: 0 before the move, 1 after it. */
export function numberAt(p: Panel, y: number, moved: number, lift = 0): number {
  const on = (level: number) => p.h * (1 - level / 100) - p.num.h - 14 - WAVE >= EDGE;
  const low = Math.max(EDGE, p.say.y - p.num.h - 10);
  const keep = (v: number) => Math.min(low, Math.max(EDGE, v));
  const stand = (above: boolean) =>
    keep(above ? y - p.num.h - 14 - Math.max(0, lift) : y + 24 - lift * 0.4);
  const a = on(p.from ?? 0);
  const b = on(p.now);
  if (a === b) return stand(a);
  const t = smooth(moved);
  return stand(a) * (1 - t) + stand(b) * t;
}

/** The top of the old level's words: on the side of its line the water left, or the nearest place with room
 *  that is clear of the other words and of the surface. It does not move with the water. */
export function wasAt(p: Panel): number {
  const line = p.h * (1 - (p.from ?? 0) / 100);
  const surface = p.h * (1 - p.now / 100);
  const under = line + 10;
  const above = line - p.was.h - 10;
  const num = { ...p.num, y: numberAt(p, surface, 1) };
  const waves = { x: 0, w: 1e4, y: surface - 9, h: 18 };
  const cost = (y: number) => {
    const at = { ...p.was, y };
    const out = Math.max(0, 2 - y) + Math.max(0, y + p.was.h + 2 - p.h);
    const lines = over(at, waves) + over(at, { x: 0, w: 1e4, y: line - 5, h: 10 });
    return (
      out * 1e4 +
      (over(at, num) + over(at, p.say)) * 10 +
      lines +
      Math.abs(y + p.was.h / 2 - line) / 2
    );
  };
  const places = [
    ...(p.now < (p.from ?? 0) ? [above, under] : [under, above]),
    p.say.y - p.was.h - 8,
    surface - p.was.h - 14,
    surface + 14,
  ];
  return places.reduce((best, y) => (cost(y) < cost(best) ? y : best));
}
