// Boxes for the partner map's flights (PartnerMap.tsx): where a state's districts sit, padded and
// shaped to the map's frame, and the in-between boxes of a flight.

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The smallest box around some points. */
export function box(points: readonly (readonly [number, number])[]): Box {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** The box around an SVG path drawn with absolute commands (as d3 writes them). */
export function pathBox(d: string): Box {
  const pts: [number, number][] = [];
  for (const m of d.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)) pts.push([+m[1], +m[2]]);
  return box(pts);
}

/**
 * The box to show: `b` grown by `pad` (a share of its larger side) on every edge, at least `min`
 * wide, and widened or heightened to the map's own `ratio` so nothing is squashed.
 */
export function fitBox(b: Box, ratio: number, pad: number, min: number): Box {
  const grow = Math.max(b.w, b.h) * pad;
  let w = Math.max(b.w + grow * 2, min);
  let h = Math.max(b.h + grow * 2, min / ratio);
  if (w / h > ratio) h = w / ratio;
  else w = h * ratio;
  return { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h };
}

/** A box part of the way (`t`, 0 to 1) from `a` to `b`, zooming evenly rather than in a rush. */
export function lerpBox(a: Box, b: Box, t: number): Box {
  // Width changes by a constant ratio per step, so a long zoom does not race at the start.
  const w = a.w * Math.pow(b.w / a.w, t);
  const h = w * (a.h / a.w + (b.h / b.w - a.h / a.w) * t);
  const cx = a.x + a.w / 2 + (b.x + b.w / 2 - (a.x + a.w / 2)) * t;
  const cy = a.y + a.h / 2 + (b.y + b.h / 2 - (a.y + a.h / 2)) * t;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

/** `b` zoomed out just enough to leave `share` of the frame's height empty above what it showed. */
export function roomAbove(b: Box, share: number): Box {
  const h = b.h / (1 - share);
  const w = h * (b.w / b.h);
  return { x: b.x + b.w / 2 - w / 2, y: b.y + b.h - h, w, h };
}

/** The dots moved apart, each as little as it takes, until their middles stand `gap` from one another. */
export function apart(dots: readonly (readonly [number, number])[], gap: number) {
  const at = dots.map(([x, y]): [number, number] => [x, y]);
  for (let round = 0; round < 200; round++) {
    let touching = false;
    for (let i = 0; i < at.length; i++)
      for (let j = i + 1; j < at.length; j++) {
        const dx = at[j][0] - at[i][0];
        const dy = at[j][1] - at[i][1];
        const d = Math.hypot(dx, dy);
        if (d >= gap * 0.999) continue;
        touching = true;
        const push = (gap - d) / 2;
        // two at the very same place go left and right
        const [ux, uy] = d ? [dx / d, dy / d] : [1, 0];
        at[i] = [at[i][0] - ux * push, at[i][1] - uy * push];
        at[j] = [at[j][0] + ux * push, at[j][1] + uy * push];
      }
    if (!touching) break;
  }
  return at;
}

/** Which dots of a crowd show, as the distance from each to the nearest dot chosen before it. The dot in the
 *  thick of its crowd is chosen first, then always the one farthest from those chosen: where a dot takes `n`
 *  units, those with that much room show, and none of them touch. */
export function dotRoom(dots: readonly (readonly [number, number])[], crowd = 12): number[] {
  const gap = (i: number, j: number) =>
    Math.hypot(dots[i][0] - dots[j][0], dots[i][1] - dots[j][1]);
  const all = dots.map((_, i) => i);
  const near = all.map((i) => all.filter((j) => gap(i, j) < crowd).length);
  const room = all.map(() => 999);
  const left = new Set(all);
  while (left.size) {
    // among the dots with plenty of room, the one with the most around it
    const next = [...left].reduce((a, b) => {
      const [ra, rb] = [Math.min(room[a], crowd), Math.min(room[b], crowd)];
      return rb > ra || (rb === ra && near[b] > near[a]) ? b : a;
    });
    left.delete(next);
    for (const j of left) room[j] = Math.min(room[j], gap(next, j));
  }
  return room.map((r) => Math.round(r * 100) / 100);
}
