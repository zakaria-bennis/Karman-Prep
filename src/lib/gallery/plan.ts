/*
 * The research museum's floor plan: one round hallway (founder, 2026-12-24), walked one exhibit at a time, on and back,
 * from the opening to the last work, where the visitor rises out of it (founder, 2026-12-28). Plain numbers, tested
 * without a browser. The hall and its exhibits are made by scripts/dev/museum/.
 *
 * The hall is made of equal bays along a round wall. Every bay has its own frame: x to the right along the wall, y up
 * from the floor, z from the wall into the room, all in meters.
 */

/** Stop 0 is the opening, then the works; round the ring comes the opening again, which only the eye gets to. */
export const WORKS = [
  "retrieval",
  "mixed",
  "steps",
  "spacing",
  "review",
  "tutoring",
  "ai",
] as const;
export type WorkKey = (typeof WORKS)[number];
export const STOPS = WORKS.length + 1;

/** The wall's radius, and the turn from one bay to the next (hall.py: R and STEP). */
export const RADIUS = 16;
export const BAY = 5 / 16;
/** Where the words stand below the works, a bay needs no plain wall for them: from `from` to `to` meters along it is left
 *  out (files.ts, shorter), so that the next exhibit looks in at the edge of the picture. */
export const CUT = { from: 1.2, to: 3.4 };
export const SHORT = BAY - (CUT.to - CUT.from) / RADIUS;

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
/** The stop whose bay stands at any place round the ring. */
export const lap = (p: number) => ((p % STOPS) + STOPS) % STOPS;

/** How quickly a step is made: nine tenths of the way in just under a second, and a soft arrival. */
const PACE = 4.4;
/** On a phone a step takes about half a second, and so does what is left of the way when a finger lets go. */
export const QUICK = 7.6;
export const FLUNG = 9.5;
/** The walk's next place and speed, `dt` seconds on: a spring without a bounce, so a step can begin inside another. */
export function follow(
  p: number,
  v: number,
  goal: number,
  dt: number,
  rate = PACE
): [number, number] {
  const off = p - goal;
  const push = (v + rate * off) * dt;
  const fade = Math.exp(-rate * dt);
  const [next, pace] = [goal + (off + push) * fade, (v - rate * push) * fade];
  return Math.abs(next - goal) < 0.0002 && Math.abs(pace) < 0.002 ? [goal, 0] : [next, pace];
}

/** How plainly the words of stop `k` show while the visitor is at `p`. */
export const spoken = (k: number, p: number) => 1 - smooth((Math.abs(p - k) - 0.26) / 0.2);

/** True where the words stand below the work instead of beside it. */
export const stacked = (aspect: number) => aspect < 1.12;

/** The top and bottom of the room a work has when its words stand below it, as parts of the picture's height. */
export type Room = [number, number];

/** Where the visitor stands and looks. */
export interface Pose {
  /** The turn from one bay to the next here: BAY, or SHORT. */
  bay: number;
  /** The place along the ring, in radians. */
  turn: number;
  /** From the wall, in meters. */
  out: number;
  /** Eye height. */
  y: number;
  /** 0 faces the wall, positive looks ahead along the hall. Radians. */
  yaw: number;
  /** Half the picture's height at one meter away. */
  tall: number;
  /** The picture's middle above the eye, in half-heights: upright lines stay upright. */
  lift: number;
}

const EYE = 1.55;
const OUT = 4.9;
/** The lowest and highest point of any exhibit. */
const SPAN = [0.3, 2.9];
/** On a phone: the exhibit with what it throws and trails, and at the right edge the frame of the next one. The visitor
 *  stands a little to the right, toward it. */
const WIDE = 3.5;
const ASIDE = 0.12;

/** And beside its words, on a sideways tablet: the gardener who sits down leans out to the left. */
const BROAD: Partial<Record<WorkKey, number>> = { spacing: 5.32 };

/** Standing at stop `k`. */
export function at(k: number, aspect: number, room: Room): Pose {
  const narrow = stacked(aspect);
  const bay = narrow ? SHORT : BAY;
  if (k === 0) {
    return {
      bay,
      turn: 0,
      out: narrow ? 4.2 : 4.4,
      y: EYE,
      yaw: narrow ? 0.84 : 0.8,
      tall: narrow ? 0.62 : 0.46,
      lift: narrow ? 0.02 : 0.05,
    };
  }
  const turn = k * bay;
  if (narrow) {
    const [low, high] = SPAN;
    const [top, bottom] = room;
    const h = Math.max(WIDE / aspect, (high - low + 0.12) / (bottom - top));
    const middle = (low + high) / 2 + ((top + bottom) / 2 - 0.5) * h;
    return {
      bay,
      turn: turn + ASIDE / RADIUS,
      out: OUT,
      y: EYE,
      yaw: 0,
      tall: h / 2 / OUT,
      lift: (middle - EYE) / (h / 2),
    };
  }
  /* the exhibit's frame on the left, the plain wall for its words on the right */
  const h = Math.max(3.46, (BROAD[WORKS[k - 1]] ?? 5.1) / aspect);
  return {
    bay,
    turn: turn + 1.08 / RADIUS,
    out: OUT,
    y: EYE,
    yaw: 0,
    tall: h / 2 / OUT,
    lift: (1.65 - EYE) / (h / 2),
  };
}

/*
 * The way in and out is straight through the ceiling (founder, 2026-12-25: "literally fall through the ceiling of the
 * museum"). The page the visitor comes from lies on top of the museum, as the floor above. Right ahead of them the ceiling
 * is open, and its thick edge is dressed like the wall: a cornice, then carved panels (scene.ts, slab). They drop at the
 * pace of a real fall, looking straight ahead all the while, and land where they would stand anyway; leaving is one jump
 * back up, the same way.
 */
/** The slab's lower side, and the two strips of wall that dress its edge, from the top down (hall.py: heights there). */
export const SLAB: { under: number; strips: [number, number][] } = {
  under: 4.02,
  strips: [
    [3.04, 3.64],
    [0.04, 0.962],
  ],
};
/** Its upper side, where the page lies. */
export const FLOOR_ABOVE = SLAB.strips.reduce((y, [lo, hi]) => y + hi - lo, SLAB.under);
/** The cornice stands out this far at its top (ornament.py, CROWN). */
const LEDGE = 0.19;
const PULL = 9.8;

/** How far ahead of the visitor the slab's edge is: it passes as large on a phone as on a wide screen. */
export const ahead = (pose: Pose) => clamp(1.25 / pose.tall, 1.6, 3.4) + LEDGE;
/** Half the picture's height, in meters, at the slab's edge. */
const half = (pose: Pose) => pose.tall * (ahead(pose) - LEDGE);
/** The eye's height at which the page above just fills the picture. */
const above = (pose: Pose) => FLOOR_ABOVE + half(pose) * (1 - pose.lift);
/** Where the page's lower end is in the picture: 1 at its bottom, 0 once it has gone over the top. */
export const lid = (pose: Pose) => clamp((1 + pose.lift - (FLOOR_ABOVE - pose.y) / half(pose)) / 2);

/** The moment of the fall at which the page has gone up by `up`, a part of the picture's height. */
export const begun = (up: number, pose: Pose) => Math.sqrt((4 * up * half(pose)) / PULL);

/** How long the fall takes, in seconds. */
const drop = (pose: Pose) => Math.sqrt((2 * (above(pose) - pose.y)) / PULL);
/** On the feet, until the knees are straight again. */
const KNEES = 0.62;
/** The crouch before the jump. */
const CROUCH = 0.2;
export const landed = (pose: Pose) => drop(pose) + KNEES;
export const risen = (pose: Pose) => CROUCH + drop(pose);

/** `t` seconds after the page lets go; the visitor ends up standing at `pose`. */
export function landing(t: number, pose: Pose): Pose {
  const s = t - drop(pose);
  if (s < 0) return { ...pose, y: above(pose) - (PULL * t * t) / 2 };
  /* the legs take it: quickly down, softly up */
  const u = clamp(s / KNEES);
  return { ...pose, y: pose.y - 0.42 * Math.sin(Math.PI * Math.pow(u, 0.62)) * (1 - u) };
}

/** `t` seconds after setting off: a short crouch, and one jump that is spent exactly at the page above. */
export function rising(t: number, pose: Pose): Pose {
  if (t < CROUCH) return { ...pose, y: pose.y - 0.16 * Math.sin((Math.PI * t) / CROUCH) };
  const left = Math.max(0, risen(pose) - t);
  return { ...pose, y: above(pose) - (PULL * left * left) / 2 };
}

const between = (a: number, b: number, t: number) => a + (b - a) * t;

/** How far the wall goes by on the screen from one exhibit to the next, as a part of the picture's width: what a finger
 *  on it has to go for the exhibit to stay under it. */
export function stride(aspect: number, room: Room): number {
  const { bay, tall, out } = at(1, aspect, room);
  return (bay * RADIUS) / (2 * tall * out * aspect);
}

/** Where the visitor is at `p`, from the opening to the last work; a finger can pull a little past either. */
export function stand(p: number, aspect: number, room: Room): Pose {
  const k = clamp(Math.floor(p), 0, WORKS.length - 1);
  const t = p - k;
  const a = at(k, aspect, room);
  const b = at(k + 1, aspect, room);
  /* the way along keeps its pace; turning the head and stepping nearer ease in and out */
  const e = smooth(t);
  return {
    bay: a.bay,
    turn: between(a.turn, b.turn, t),
    out: between(a.out, b.out, e),
    y: EYE,
    yaw: between(a.yaw, b.yaw, e),
    tall: between(a.tall, b.tall, e),
    lift: between(a.lift, b.lift, e),
  };
}
