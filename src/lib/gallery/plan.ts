/*
 * The research museum's floor plan: one round hallway without an end (founder, 2026-12-24), walked one exhibit at a time
 * and only onward; after the last one the visitor is back at the opening (founder, 2026-12-28). Plain numbers, tested
 * without a browser. The hall and its exhibits are made by scripts/dev/museum/.
 *
 * The hall is made of equal bays along a round wall. Every bay has its own frame: x to the right along the wall, y up
 * from the floor, z from the wall into the room, all in meters.
 */

/** Stop 0 is the opening, 1 to 8 the works; then comes the opening again. */
export const WORKS = [
  "retrieval",
  "mixed",
  "steps",
  "spacing",
  "review",
  "tutoring",
  "ai",
  "feedback",
] as const;
export type WorkKey = (typeof WORKS)[number];
export const STOPS = WORKS.length + 1;

/** The wall's radius, and the turn from one bay to the next (hall.py: R and STEP). */
export const RADIUS = 16;
export const BAY = 5 / 16;

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
/** The stop, 0 to 8, at any place along the endless walk. */
export const lap = (p: number) => ((p % STOPS) + STOPS) % STOPS;
/** From stop `k` to place `p` the short way round. */
export const apart = (p: number, k: number) => {
  const d = lap(p - k);
  return d > STOPS / 2 ? d - STOPS : d;
};
/** The place nearest to `s` where stop `k` stands, on this lap or ahead: nothing lies before the opening. */
export const nearest = (s: number, k: number) => {
  const here = Math.round(s);
  const to = here - Math.round(apart(here, k));
  return to < here - lap(here) ? to + STOPS : to;
};

/** How quickly a step is made: nine tenths of the way in just under a second, and a soft arrival. */
const PACE = 4.4;
/** The walk's next place and speed, `dt` seconds on: a spring without a bounce, so a step can begin inside another. */
export function follow(p: number, v: number, goal: number, dt: number): [number, number] {
  const off = p - goal;
  const push = (v + PACE * off) * dt;
  const fade = Math.exp(-PACE * dt);
  const [next, pace] = [goal + (off + push) * fade, (v - PACE * push) * fade];
  return Math.abs(next - goal) < 0.0002 && Math.abs(pace) < 0.002 ? [goal, 0] : [next, pace];
}

/** How plainly the words of stop `k` show while the visitor is at `p`. */
export const spoken = (k: number, p: number) => 1 - smooth((Math.abs(apart(p, k)) - 0.26) / 0.2);

/** True where the words stand below the work instead of beside it. */
export const stacked = (aspect: number) => aspect < 1.12;

/** The top and bottom of the room a work has when its words stand below it, as parts of the picture's height. */
export type Room = [number, number];

/** Where the visitor stands and looks. */
export interface Pose {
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
/** The lowest and highest point of any exhibit, and how wide one is with what it throws and trails. */
const SPAN = [0.3, 2.9];
const WIDE = 2.85;
/** Some want more room on a phone, or the visitor a little to one side: width, and meters to the right. */
const ROOMY: Partial<Record<WorkKey, [number, number]>> = { review: [3.02, 0.11] };

/** Standing at stop `k` (0 to 8). */
export function at(k: number, aspect: number, room: Room): Pose {
  const narrow = stacked(aspect);
  if (k === 0) {
    return {
      turn: 0,
      out: narrow ? 4.2 : 4.4,
      y: EYE,
      yaw: narrow ? 1.12 : 0.8,
      tall: narrow ? 0.62 : 0.46,
      lift: narrow ? 0.02 : 0.05,
    };
  }
  const turn = k * BAY;
  if (narrow) {
    const [low, high] = SPAN;
    const [wide, aside] = ROOMY[WORKS[k - 1]] ?? [WIDE, 0];
    const [top, bottom] = room;
    const h = Math.max(wide / aspect, (high - low + 0.12) / (bottom - top));
    const middle = (low + high) / 2 + ((top + bottom) / 2 - 0.5) * h;
    return {
      turn: turn + aside / RADIUS,
      out: OUT,
      y: EYE,
      yaw: 0,
      tall: h / 2 / OUT,
      lift: (middle - EYE) / (h / 2),
    };
  }
  /* the exhibit's frame on the left, the plain wall for its words on the right */
  const h = Math.max(3.46, 5.1 / aspect);
  return {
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

/** Where the visitor is at `p`, any number of laps along. */
export function stand(p: number, aspect: number, room: Room): Pose {
  const k = Math.floor(p);
  const t = p - k;
  const laps = Math.floor(k / STOPS) * STOPS * BAY;
  const a = at(lap(k), aspect, room);
  const b = at(lap(k + 1), aspect, room);
  const next = lap(k + 1) === 0 ? STOPS * BAY : 0;
  /* the way along keeps its pace; turning the head and stepping nearer ease in and out */
  const e = smooth(t);
  return {
    turn: laps + between(a.turn, b.turn + next, t),
    out: between(a.out, b.out, e),
    y: EYE,
    yaw: between(a.yaw, b.yaw, e),
    tall: between(a.tall, b.tall, e),
    lift: between(a.lift, b.lift, e),
  };
}
