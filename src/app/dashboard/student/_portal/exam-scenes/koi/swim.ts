// How the koi swim. They go round in calm rings, as koi in a pond do, each with water of its own before and behind
// it, so that every one is seen whole; the rings wander and breathe, so no round is like the last. A fish heads for
// its place in the ring and turns no tighter than it can, and its body follows the way its head went, so it bends in
// a turn as a real one does. It is worked out in steps of its own, the same however fast the screen paints.

/** Points along one fish, from its snout to the end of its tail. */
export const POINTS = 40;
/** How far those points reach, in body lengths (the tail fin goes on past 1). */
export const REACH = 1.34;

const STEP = 1 / 30;
const TRAIL = 0.02;

export interface Fish {
  /** Body length, in heights of the card. */
  size: number;
  /** How deep it swims: 0 at the surface, 1 on the bed. */
  deep: number;
  coat: number;
  x: number;
  y: number;
  heading: number;
  turning: number;
  speed: number;
  /** Where its tail is in its beat, and how hard it beats. */
  beat: number;
  effort: number;
  /** The way its snout went, newest first. */
  trail: number[];
}

/** A long ring in the water: from one side to the other, its lower and upper lane, and which way round they go. */
export interface Ring {
  from: number;
  to: number;
  low: number;
  high: number;
  way: 1 | -1;
  /** Where in it the first fish begins. */
  start: number;
}

export interface Water {
  rings: readonly Ring[];
  /** How many fish have a place in a ring. */
  places: number;
  /** The card's width in its heights. */
  shape: number;
  size: number;
}

const wrapped = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** How deep each fish swims, its size, and its coat (the row in the picture of coats), in the order they come. */
const SHOAL: readonly (readonly [number, number, number])[] = [
  [0.3, 1.08, 0],
  [0.5, 0.98, 1],
  [0.22, 1.02, 4],
  [0.42, 0.94, 3],
  [0.55, 0.98, 7],
  [0.28, 0.92, 5],
  [0.38, 1.0, 2],
  [0.48, 0.92, 6],
];

export const FISH = SHOAL.length;

/** The point of a ring this far along it, `t` making it wander a little. */
function along(ring: Ring, far: number, t: number, own: number): [number, number] {
  const r = (ring.high - ring.low) / 2;
  const flat = Math.max(0.05, ring.to - ring.from - 2 * r);
  const round = 2 * flat + 2 * Math.PI * r;
  let s = far - Math.floor(far / round) * round;
  const mid = (ring.high + ring.low) / 2;
  let at: [number, number];
  if (s < flat) at = [ring.from + r + s, ring.low];
  else if ((s -= flat) < Math.PI * r)
    at = [ring.to - r + r * Math.sin(s / r), mid - r * Math.cos(s / r)];
  else if ((s -= Math.PI * r) < flat) at = [ring.to - r - s, ring.high];
  else {
    s -= flat;
    at = [ring.from + r - r * Math.sin(s / r), mid + r * Math.cos(s / r)];
  }
  return [
    at[0] + 0.07 * Math.sin(t * 0.071) + 0.03 * Math.sin(t * 0.19 + own),
    at[1] + 0.028 * Math.sin(t * 0.23 + own * 1.7) + 0.02 * Math.sin(at[0] * 2.7 + t * 0.09 + own),
  ];
}

const roundOf = (ring: Ring) => {
  const r = (ring.high - ring.low) / 2;
  return 2 * Math.max(0.05, ring.to - ring.from - 2 * r) + 2 * Math.PI * r;
};

/** The order in which the places of a ring are taken, so that a few make a good picture too. */
const TAKEN = { 3: [0, 1, 2], 4: [0, 2, 1, 3], 6: [0, 1, 5, 2, 4, 3] } as Record<number, number[]>;

export function shoal(water: Water, begin: number) {
  const { rings, shape, places } = water;
  const each = places / rings.length;
  const pace = 0.17 * water.size;
  /** Where a fish belongs at this moment, so far ahead of its own place. */
  const place = (i: number, t: number, lead: number): [number, number] => {
    const ring = rings[i % rings.length];
    const slot = (TAKEN[each] ?? TAKEN[4])[Math.floor(i / rings.length) % each];
    // they all slow down and go on together
    const swum = pace * (t + 3.2 * Math.sin(t * 0.13 + (i % rings.length)));
    const own = 0.06 * Math.sin(t * 0.17 + i * 2.1) + 0.05 * Math.sin(i * 5.3);
    const far = swum + (slot / each) * roundOf(ring) + own + lead + ring.start;
    return along(ring, ring.way * far, t, i * 1.9);
  };
  let at = 0;
  let begun = false;
  const fish: Fish[] = SHOAL.map(([deep, size, coat], i) => ({
    size: size * water.size,
    deep,
    coat,
    x: 0,
    y: 0,
    heading: 0,
    turning: 0,
    speed: pace,
    beat: i * 1.7,
    effort: 0.6,
    trail: [],
  }));
  /** Puts every fish where it belongs; one whose day has not come waits past the card's end. */
  const settle = (t: number) =>
    fish.forEach((f, i) => {
      const away = i < begin ? 0 : shape + 3 + i;
      const points = Array.from({ length: 90 }, (_, k) => place(i, t, -k * TRAIL));
      f.trail = points.flatMap(([x, y]) => [x + away, y]);
      [f.x, f.y] = f.trail;
      f.heading = Math.atan2(f.trail[1] - f.trail[3], f.trail[0] - f.trail[2]);
    });

  const step = (count: number, t: number) => {
    fish.forEach((f, i) => {
      const here = i < count;
      const lead = 0.3 * f.size;
      const goal: [number, number] = here ? place(i, t, lead) : [shape + 4 + i, 0.5];
      const [dx, dy] = [goal[0] - f.x, goal[1] - f.y];
      const far = Math.hypot(dx, dy);
      const want = wrapped(Math.atan2(dy, dx) - f.heading);
      // behind its place it swims a little harder, before it, it lets itself glide
      const go = Math.min(3 * pace, Math.max(0.35 * pace, pace * (1 + 3.5 * (far - lead))));
      f.speed += (go - f.speed) * STEP * 1.6;
      const most = Math.max(f.speed, 0.5 * pace) / (0.24 * f.size);
      const turn = Math.max(-most, Math.min(most, want * 2.2));
      f.turning += (turn - f.turning) * STEP * 4;
      f.heading = wrapped(f.heading + f.turning * STEP);
      f.x += Math.cos(f.heading) * f.speed * STEP;
      f.y += Math.sin(f.heading) * f.speed * STEP;
      const work = 0.75 * Math.min(1.3, f.speed / pace) + Math.min(0.3, Math.abs(f.turning) * 0.4);
      f.effort += (work - f.effort) * STEP * 1.2;
      f.beat += (1.6 + 3.4 * f.effort) * STEP;
      if (Math.hypot(f.x - f.trail[0], f.y - f.trail[1]) >= TRAIL) {
        f.trail.unshift(f.x, f.y);
        f.trail.length -= 2;
      }
    });
  };

  return {
    fish,
    /** Swims on to this moment, with so many of them here. */
    to(t: number, count: number) {
      if (!begun || t - at > 40) settle((at = Math.max(0, t - 6)));
      begun = true;
      while (at + STEP <= t) {
        at += STEP;
        step(count, at);
      }
      return t - at;
    },
  };
}

/** Lays a fish's middle line along the way it swam, with the wave of its swimming in it: x, y and direction for each
 *  point. `ahead` is the time since the last step. */
export function spine(f: Fish, ahead: number, out: Float32Array, row: number) {
  const { trail, size } = f;
  const gap = (REACH * size) / (POINTS - 1);
  const xs: number[] = [];
  const ys: number[] = [];
  let px = f.x + Math.cos(f.heading) * f.speed * ahead;
  let py = f.y + Math.sin(f.heading) * f.speed * ahead;
  xs.push(px);
  ys.push(py);
  let need = gap;
  for (let i = 0; i < trail.length && xs.length < POINTS; i += 2) {
    let far = Math.hypot(trail[i] - px, trail[i + 1] - py);
    while (far >= need && xs.length < POINTS) {
      const k = need / far;
      px += (trail[i] - px) * k;
      py += (trail[i + 1] - py) * k;
      far -= need;
      xs.push(px);
      ys.push(py);
      need = gap;
    }
    need -= far;
    px = trail[i];
    py = trail[i + 1];
  }
  while (xs.length < POINTS) {
    const n = xs.length;
    xs.push(2 * xs[n - 1] - xs[n - 2]);
    ys.push(2 * ys[n - 1] - ys[n - 2]);
  }
  const beat = f.beat + (1.6 + 3.4 * f.effort) * ahead;
  const wave = (i: number) => {
    const s = (i / (POINTS - 1)) * REACH;
    const swing = 0.012 - 0.02 * s + 0.075 * s * s;
    return size * swing * (0.45 + 0.75 * f.effort) * Math.sin(beat - s * 5.6);
  };
  const line: [number, number][] = xs.map((x, i) => {
    const [a, b] = [Math.max(0, i - 1), Math.min(POINTS - 1, i + 1)];
    const [dx, dy] = [xs[a] - xs[b], ys[a] - ys[b]];
    const far = Math.hypot(dx, dy) || 1;
    return [x - (dy / far) * wave(i), ys[i] + (dx / far) * wave(i)];
  });
  line.forEach(([x, y], i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(POINTS - 1, i + 1)]];
    out.set([x, y, Math.atan2(a[1] - b[1], a[0] - b[0]), 0], (row * POINTS + i) * 4);
  });
}
