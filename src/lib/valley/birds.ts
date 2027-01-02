/*
 * The birds over the landscape: one bird, and the way it flies, for everywhere the site draws one (the sky of the home
 * page's opening, components/site/home/Flock.tsx, and the flock over the village, village/village.ts). Founder,
 * 2026-12-31: "realistic ... like the shadows of birds flying. Right now, they look like greater-than signs."
 *
 * - It has a bill, a head, a breast and a fanned tail, and two wings of two parts: the arm turns at the shoulder and the
 *   hand at the wrist.
 * - The stroke down is quick, with the wing at full stretch. The stroke up is slower: the wrist folds, the hand hangs
 *   and is drawn in, as in films of gulls and crows.
 * - After some beats it glides, a little arched, and it leans into its turns.
 * - A flock is a loose crowd with room between the birds, never two arms of a V.
 *
 * Lengths are in half wingspans. `f` is forward, `u` up, `s` to the bird's right.
 */

type Point = [f: number, s: number];
/** One wing laid flat, from the shoulder out. The arm ends at the wrist; the hand begins there. */
const SHOULDER = 0.055;
const WRIST = 0.44;
/** The front edge bends forward to the wrist and back to the tip; the back edge is cut in at the wrist. */
const ARM_FRONT: Point[] = [
  [0.13, SHOULDER],
  [0.19, 0.24],
  [0.215, WRIST],
];
const ARM_BACK: Point[] = [
  [-0.085, WRIST],
  [-0.12, 0.25],
  [-0.115, SHOULDER],
];
const HAND: Point[] = [
  [0.165, 0.62],
  [0.07, 0.82],
  [-0.07, 1],
  [-0.1, 0.93],
  [-0.115, 0.78],
  [-0.1, 0.6],
];
/** The body from the bill to the root of the tail: how far forward, and how thick. */
const BODY: Point[] = [
  [0.4, 0.004],
  [0.345, 0.018],
  [0.32, 0.042],
  [0.27, 0.05],
  [0.215, 0.048],
  [0.11, 0.075],
  [-0.03, 0.078],
  [-0.17, 0.052],
  [-0.3, 0.034],
  [-0.43, 0.02],
];
const TAIL: Point[] = [
  [-0.15, 0.04],
  [-0.3, 0.085],
  [-0.455, 0.135],
  [-0.49, 0.06],
  [-0.495, 0],
];

/** How a bird holds itself at one moment. Angles in radians. */
export interface Pose {
  /** How far the arm is raised. */
  arm: number;
  /** How far the hand is raised against the arm. */
  hand: number;
  /** How far the wing is drawn in, 0 to 1. */
  fold: number;
  /** How far the body has been lifted by the beat. */
  lift: number;
}

/** The share of a beat that is the stroke down. */
export const DOWN = 0.38;
const GLIDE: Pose = { arm: 0.13, hand: -0.2, fold: 0.1, lift: 0 };

/** One beat, `at` from 0 (wings at the top) to 1 (there again). */
export function beat(at: number): Pose {
  const c = at - Math.floor(at);
  const down = c < DOWN;
  const way = down ? c / DOWN : (c - DOWN) / (1 - DOWN);
  const swing = Math.sin(Math.PI * way);
  return {
    arm: 0.16 + 0.6 * Math.cos(Math.PI * way) * (down ? 1 : -1),
    /* pressed against the air the hand trails above the arm; on the way up it hangs */
    hand: down ? 0.2 * swing : -0.95 * swing,
    fold: down ? 0 : swing,
    lift: 0.05 * Math.sin(2 * Math.PI * (c - 0.12)),
  };
}

export interface Bird {
  /** Beats a second. */
  rate: number;
  /** Where in its own time it is, so that no two beat together. */
  seed: number;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How hard a bird works at `t` seconds, 1 beating to 0 gliding. */
export const effort = (b: Bird, t: number): number =>
  smooth(-0.5, 0.05, Math.sin(t * 0.83 + b.seed * 6.283) + 0.35 * Math.sin(t * 0.47 + b.seed * 17));

/** A bird at `t` seconds. `calm` (0 to 1) settles it into a glide. */
export function pose(b: Bird, t: number, calm = 0): Pose {
  const now = beat(t * b.rate + b.seed * 9);
  const e = effort(b, t) * (1 - calm);
  const mix = (k: keyof Pose) => GLIDE[k] + (now[k] - GLIDE[k]) * e;
  return { arm: mix("arm"), hand: mix("hand"), fold: mix("fold"), lift: mix("lift") };
}

/** Where a point of the wing is in this pose: forward, up and out from the middle of the bird. */
function winged([f, s]: Point, p: Pose): [number, number, number] {
  const arm = Math.min(s, WRIST) - SHOULDER;
  const hand = Math.max(0, s - WRIST);
  const tilt = p.arm + p.hand;
  /* drawn in, the hand points back and the whole wing is shorter */
  const back = p.fold * 0.75;
  const reach = 1 - 0.16 * p.fold;
  return [
    f * (1 - 0.1 * p.fold) + p.fold * 0.07 * (arm / WRIST) - hand * Math.sin(back),
    (arm * Math.sin(p.arm) + hand * Math.sin(tilt)) * reach,
    SHOULDER + (arm * Math.cos(p.arm) + hand * Math.cos(tilt) * Math.cos(back)) * reach,
  ];
}

/** How a bird lies before the eye. Radians. */
export interface Aim {
  /** 0 flies to the right, π to the left, between them toward the eye. */
  heading: number;
  /** Climbing. */
  climb: number;
  /** Leaning to its right. */
  bank: number;
  /** How far from below it is seen. */
  below: number;
}

/** Adds a bird's outline to the path of `g`, its middle at x, y and `half` a wingspan in pixels. Fill it once. */
export function trace(
  g: Pick<CanvasRenderingContext2D, "moveTo" | "lineTo" | "quadraticCurveTo" | "closePath">,
  x: number,
  y: number,
  half: number,
  p: Pose,
  { heading, climb, bank, below }: Aim
) {
  const [ch, sh, cc, sc] = [Math.cos(heading), Math.sin(heading), Math.cos(climb), Math.sin(climb)];
  const [cb, sb, ce, se] = [Math.cos(bank), Math.sin(bank), Math.cos(below), Math.sin(below)];
  const flat = (f: number, u: number, s: number): [number, number] => {
    const up = u * cb - s * sb;
    const side = s * cb + u * sb;
    const ahead = f * cc - up * sc;
    const high = f * sc + up * cc + p.lift;
    const X = ahead * ch - side * sh;
    const Z = ahead * sh + side * ch;
    return [x + X * half, y - (high * ce + Z * se) * half];
  };
  /* a closed line through the points, rounded between `hard` ones */
  const line = (points: [number, number][]) => {
    const mid = (i: number): [number, number] => {
      const a = points[i % points.length];
      const b = points[(i + 1) % points.length];
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    };
    g.moveTo(...mid(points.length - 1));
    points.forEach((q, i) => g.quadraticCurveTo(...q, ...mid(i)));
    g.closePath();
  };
  /* every part must be wound the same way, or one cuts a hole in another */
  const part = (points: [number, number][]) => {
    let area = 0;
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      area += a[0] * b[1] - b[0] * a[1];
    });
    line(area < 0 ? points.reverse() : points);
  };
  for (const side of [1, -1]) {
    const out = (q: Point) => {
      const [f, u, s] = winged(q, p);
      return flat(f, u, s * side);
    };
    /* the arm reaches a little into the body, so that no light shows between them */
    const root = (f: number) => flat(f, 0, 0);
    part([
      root(0.12),
      ...ARM_FRONT.map(out),
      ...HAND.slice(0, 1).map(out),
      out(HAND[5]),
      ...ARM_BACK.map(out),
      root(-0.11),
    ]);
    part([out(ARM_FRONT[2]), ...HAND.map(out), out(ARM_BACK[0])]);
  }
  /* round things look as thick from every side: the body is as wide as its points say, across its own line */
  const [x0, y0] = flat(0.4, 0, 0);
  const [x1, y1] = flat(-0.43, 0, 0);
  const long = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / long;
  const ny = (x1 - x0) / long;
  const edge = (sign: number) =>
    BODY.map(([f, r]): [number, number] => {
      const [a, b] = flat(f, 0, 0);
      return [a + nx * r * half * sign, b + ny * r * half * sign];
    });
  part([...edge(1), ...edge(-1).reverse()]);
  part([
    ...TAIL.map(([f, s]) => flat(f, 0.01, s)),
    ...TAIL.slice(0, 4)
      .reverse()
      .map(([f, s]) => flat(f, 0.01, -s)),
  ]);
}

/** Places for `count` birds, a loose crowd longer than it is wide: [behind, beside, nearer], about one apart. */
export function crowd(count: number, random: () => number): [number, number, number][] {
  const places: [number, number, number][] = [];
  const long = 0.95 * Math.sqrt(count) + 0.3;
  for (let tries = 0; places.length < count; tries++) {
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(random());
    const place: [number, number, number] = [
      Math.cos(a) * r * long * 1.5,
      Math.sin(a) * r * long * 0.62,
      random() * 2 - 1,
    ];
    /* room to beat, less of it when the crowd is hard to fit */
    const room = 0.95 * 0.985 ** tries;
    if (places.every((q) => Math.hypot(q[0] - place[0], (q[1] - place[1]) * 1.5) > room))
      places.push(place);
  }
  return places;
}

/** The same bird in triangles, for a graphics card: x forward, y up, z to its right (wings laid flat), and for each
 *  corner what it belongs to: 0 the body, 1 a wing. BIRD_WING moves it. */
export function birdFaces(): { at: number[][]; wing: number[] } {
  const at: number[][] = [];
  const wing: number[] = [];
  const face = (of: number, ...points: number[][]) =>
    points.forEach((q) => {
      at.push(q);
      wing.push(of);
    });
  const fan = (of: number, points: number[][]) => {
    for (let i = 1; i + 1 < points.length; i++) face(of, points[0], points[i], points[i + 1]);
  };
  for (const side of [1, -1]) {
    const out = ([f, s]: Point) => [f, 0, s * side];
    const mid: Point = [0.05, WRIST];
    fan(1, [out([0.02, 0.25]), ...ARM_FRONT.map(out), ...ARM_BACK.map(out), out(ARM_FRONT[0])]);
    fan(1, [out(mid), out(ARM_FRONT[2]), ...HAND.map(out), out(ARM_BACK[0])]);
  }
  const SIDES = 6;
  const ring = ([f, r]: Point, n: number) => {
    const a = (n / SIDES) * Math.PI * 2;
    return [f, Math.cos(a) * r, Math.sin(a) * r];
  };
  for (let i = 0; i + 1 < BODY.length; i++)
    for (let n = 0; n < SIDES; n++) {
      const [a, b, c, d] = [
        ring(BODY[i], n),
        ring(BODY[i], n + 1),
        ring(BODY[i + 1], n),
        ring(BODY[i + 1], n + 1),
      ];
      face(0, a, b, c);
      face(0, b, d, c);
    }
  const flat = (side: number) => TAIL.map(([f, s]) => [f, 0.01, s * side]);
  fan(0, [[-0.2, 0.01, 0], ...flat(1)]);
  fan(0, [[-0.2, 0.01, 0], ...flat(-1)]);
  return { at, wing };
}

/** beat(), effort(), pose() and winged() for a graphics card. `at`: a corner from birdFaces. */
export const BIRD_WING = /* glsl */ `
vec3 flown(vec3 at, float wing, float rate, float seed, float t) {
  float c = fract(t * rate + seed * 9.), down = step(c, ${DOWN}), way = mix((c - ${DOWN}) / ${(1 - DOWN).toFixed(2)}, c / ${DOWN}, down), swing = sin(3.14159 * way);
  float work = smoothstep(-.5, .05, sin(t * .83 + seed * 6.283) + .35 * sin(t * .47 + seed * 17.));
  float arm = mix(${GLIDE.arm}, .16 + .6 * cos(3.14159 * way) * (down * 2. - 1.), work), hand = mix(${GLIDE.hand}, mix(-.95, .2, down) * swing, work), fold = mix(${GLIDE.fold}, (1. - down) * swing, work);
  float lift = .05 * sin(6.28318 * (c - .12)) * work;
  float s = abs(at.z), a = min(s, ${WRIST}) - ${SHOULDER}, h = max(0., s - ${WRIST}), back = fold * .75, reach = 1. - .16 * fold;
  vec3 w = vec3(at.x * (1. - .1 * fold) + fold * .07 * a / ${WRIST} - h * sin(back), (a * sin(arm) + h * sin(arm + hand)) * reach, sign(at.z) * (${SHOULDER} + (a * cos(arm) + h * cos(arm + hand) * cos(back)) * reach));
  return mix(at, w, wing) + vec3(0., lift, 0.);
}
`;
