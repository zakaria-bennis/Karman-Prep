/*
 * The way from the home page's view to our cabin, and where the eye rests there (founder, 2026-12-28). Metres from the
 * cabin's front door: x right, y up, z back toward the home page's view. Plain arithmetic, tested in way.test.ts.
 *
 * Sign-in: over the lane, round to the cabin's side window, through one pane of it, and round again to face the big
 * window over the writing table: one unbroken move. Sign-up: down the valley to the open front door.
 *
 * What the camera can see on the way decides what is in the village's files. After a change here, change the eyes in
 * scripts/dev/village/build.py too and build again.
 */
export type Page = "in" | "up" | "desk";
/** "desk": the tutor plan's welcome page (/tutors/welcome). The sign-in page's room, never flown to: the eye rests at
 *  once, turned a little further to the right, so the words stand on bare wall clear of the curtain. */
export const FILE_OF: Record<Page, "in" | "up"> = { in: "in", up: "up", desk: "in" };
export type V3 = [number, number, number];

export interface View {
  eye: V3;
  /** A direction, one long. */
  look: V3;
  /** How tall a view the eye takes in, in degrees. */
  fov: number;
  /** How far the picture is moved on the screen, as a share of its height: right, and up. */
  shift: [number, number];
}

/** The valley's units to a metre, and where the cabin's door is in them (x, height, z). */
export const METRE = 1 / 40;
export const DOOR: V3 = [0.1, -0.98535, -11];

/** The side window's right-hand lower pane, from outside: the way in goes through the middle of it. */
export const PANE: V3 = [3.32, 1.27, -2.05];

/** How far along the way in the eye passes the glass. */
export const AT_PANE = 0.75;

/** Seconds from the home page's view to rest. */
export const SECONDS: Record<Page, number> = { in: 5, up: 2.8, desk: 0 };

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mix = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const len = (a: V3) => Math.hypot(...a);
const unit = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const ease = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};

/** A smooth curve through points, walked by how much of it is left. */
function curve(points: V3[]) {
  const last = points.length - 1;
  const ends = [
    sub(mix(points[0], points[0], 0).map((v) => v * 2) as V3, points[1]),
    ...points,
    sub(points[last].map((v) => v * 2) as V3, points[last - 1]),
  ];
  const line: V3[] = [];
  const steps = 160;
  for (let i = 1; i < ends.length - 2; i++) {
    const p = ends.slice(i - 1, i + 3);
    const t = [0];
    for (let k = 1; k < 4; k++) t[k] = t[k - 1] + Math.sqrt(len(sub(p[k], p[k - 1])));
    const between = (a: V3, b: V3, ta: number, tb: number, u: number) =>
      mix(a, b, (u - ta) / (tb - ta));
    for (let k = 0; k < steps; k++) {
      const u = t[1] + ((t[2] - t[1]) * k) / steps;
      const a = [0, 1, 2].map((j) => between(p[j], p[j + 1], t[j], t[j + 1], u));
      const b = [0, 1].map((j) => between(a[j], a[j + 1], t[j], t[j + 2], u));
      line.push(between(b[0], b[1], t[1], t[2], u));
    }
  }
  line.push(points[last]);
  const gone = [0];
  for (let i = 1; i < line.length; i++) gone[i] = gone[i - 1] + len(sub(line[i], line[i - 1]));
  const total = gone[line.length - 1];
  return {
    total,
    /** How much is left at the place on the curve nearest to `p`. */
    leftAt(p: V3) {
      let best = 0;
      line.forEach((q, i) => {
        if (len(sub(q, p)) < len(sub(line[best], p))) best = i;
      });
      return total - gone[best];
    },
    at(left: number): V3 {
      const g = total - left;
      let lo = 0;
      let hi = line.length - 1;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (gone[m] <= g) lo = m;
        else hi = m;
      }
      const share = (g - gone[lo]) / (gone[hi] - gone[lo] || 1);
      return mix(line[lo], line[hi], Math.min(1, Math.max(0, share)));
    },
  };
}

/** Goes through every [when, what] without ever turning back between two of them. */
function through(keys: [number, number][]) {
  const slope = keys.slice(1).map((k, i) => (k[1] - keys[i][1]) / (k[0] - keys[i][0]));
  const lean = keys.map((_, i) =>
    i === 0 || i === keys.length - 1 || slope[i - 1] * slope[i] <= 0
      ? 0
      : 2 / (1 / slope[i - 1] + 1 / slope[i])
  );
  return (x: number) => {
    let i = 0;
    while (i < keys.length - 2 && x > keys[i + 1][0]) i++;
    const w = keys[i + 1][0] - keys[i][0];
    const t = Math.min(1, Math.max(0, (x - keys[i][0]) / w));
    const s = 1 - t;
    return (
      keys[i][1] * (1 + 2 * t) * s * s +
      lean[i] * w * t * s * s +
      keys[i + 1][1] * t * t * (3 - 2 * t) +
      lean[i + 1] * w * t * t * (t - 1)
    );
  };
}

/** Where the eye rests. `tall`: a screen higher than it is wide, where the picture sits above the form. */
export function resting(page: Page, aspect: number): View {
  const tall = aspect < 1;
  const at = (eye: V3, to: V3, fov: number, up = 0): View => ({
    eye,
    look: unit(sub(to, eye)),
    /* a screen narrower than a laptop's sees as far to the sides, so nothing by the words is cut off */
    fov: tall
      ? fov
      : (2 * 180 * Math.atan(Math.tan((fov * Math.PI) / 360) * Math.max(1, 1.62 / aspect))) /
        Math.PI,
    shift: [0, up],
  });
  /* on a screen no wider than a small tablet's the eye turns a little to the right, so the window is clear of the
     words */
  const aside = Math.min(1, Math.max(0, (1.62 - aspect) / 0.29)) * 0.85;
  if (page === "desk" && !tall) {
    /* the words take a larger share of a narrow screen, so there the eye turns further */
    const share = (from: number, to: number) =>
      Math.min(1, Math.max(0, (from - aspect) / (from - to)));
    return at(
      [-0.02, 1.72, -0.85],
      [0.2 + 0.42 * share(2.15, 1.62) + 0.45 * share(1.62, 1.33), 1.66, -5.4],
      42
    );
  }
  if (page !== "up")
    return tall
      ? at([-0.45, 1.75, -0.35], [-0.5, 1.68, -5.4], 58, 0.15)
      : at([-0.02, 1.72, -0.85], [aside - 0.02, 1.62, -5.4], 42);
  return tall ? at([4, 2.3, 32], [1.6, 1, 0], 47, 0.115) : at([3.6, 1.9, 13], [-3.2, 2.5, 0], 40);
}

/** The whole way for one screen: what is seen `t` of the way along, 0 to 1. */
export type Way = (t: number) => View;

export function wayTo(page: Page, from: View, aspect: number): Way {
  const end = resting(page, aspect);
  const settle = (t: number, eye: V3, look: V3): View => ({
    eye,
    look,
    fov: from.fov + (end.fov - from.fov) * ease(t),
    shift: [0, from.shift[1] + (end.shift[1] - from.shift[1]) * ease(t / 0.6)],
  });
  if (page === "up") {
    const share = (t: number) =>
      ease(t) * 0.55 + (1 - (1 - t) ** 3) * 0.45 * Math.min(1, Math.max(0, t) * 4);
    return (raw) => {
      const t = Math.min(1, Math.max(0, raw));
      const u = share(t);
      const eye = mix(from.eye, end.eye, u);
      eye[1] = from.eye[1] + (end.eye[1] - from.eye[1]) * (1 - (1 - u) ** 1.35);
      const look = unit(mix(from.look, end.look, u));
      look[1] -= Math.sin(Math.PI * u) * 0.1;
      return settle(t, eye, unit(look));
    };
  }
  const corner: V3 = [9.4, 2.35, 2.2];
  const path = curve([
    from.eye,
    [31, 13, 92],
    [17, 4.6, 22],
    corner,
    [5.6, 1.5, -1.45],
    PANE,
    [1.5, 1.5, -1.55],
    end.eye,
  ]);
  /* it slows as it nears, so each second covers a like share of what is left */
  const log = (left: number) => Math.log(left + 1.5);
  const left = through([
    [0, log(path.total)],
    [0.125, log(path.total * 0.9)],
    [0.43, log(62)],
    [0.555, log(path.leftAt(corner))],
    [AT_PANE, log(path.leftAt(PANE))],
    [1, log(0)],
  ]);
  const eyeAt = (t: number) => path.at(Math.max(0, Math.exp(left(t)) - 1.5));
  const into: V3 = [-1.6, 1.42, -2.5];
  const aim = (t: number) => {
    const inward = unit(sub(into, eyeAt(t)));
    return unit(
      mix(unit(mix(from.look, inward, ease(t / 0.41))), end.look, ease((t - 0.7) / 0.24))
    );
  };
  /* the head turns with weight: each look is a soft average of the ones around it */
  const steps = 120;
  const looks = Array.from({ length: steps + 1 }, (_, i) => aim(i / steps));
  const soft = looks.map((_, i) => {
    let sum: V3 = [0, 0, 0];
    for (let k = -6; k <= 6; k++) {
      const q = looks[Math.min(steps, Math.max(0, i + k))];
      sum = mix(sum, sub(sum, q.map((v) => -v) as V3), Math.exp((-k * k) / 10));
    }
    const near = Math.min(1, i / 6, (steps - i) / 6);
    return unit(mix(looks[i], unit(sum), near));
  });
  /* the words stand on the right of a wide screen, so the side window passes on the left of them */
  const aside = aspect < 1 ? 0 : 0.3 * Math.min(1, aspect / 1.8);
  return (raw) => {
    const t = Math.min(1, Math.max(0, raw));
    const i = Math.min(steps - 1, Math.floor(t * steps));
    const view = settle(t, eyeAt(t), unit(mix(soft[i], soft[i + 1], t * steps - i)));
    view.shift[0] = -aside * ease((t - 0.36) / 0.2) * (1 - ease((t - 0.7) / 0.2));
    return view;
  };
}
