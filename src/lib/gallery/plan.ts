/*
 * The research museum's floor plan (founder, 2026-12-24): one round hallway without an end. The visitor scrolls as
 * freely as on any page, for as many laps as they like; an exhibit only slows the walk a little. Plain numbers, tested
 * without a browser. The hall and its exhibits are made by scripts/dev/museum/.
 *
 * The hall is made of equal bays along a round wall. Every bay has its own frame: x to the right along the wall, y up
 * from the floor, z from the wall into the room, all in meters.
 */

/** Stop 0 is the entrance, 1 to 8 the works, 9 a week at Karman; then comes the entrance again. */
export const WORKS = [
  "retrieval",
  "spacing",
  "review",
  "mixed",
  "feedback",
  "tutoring",
  "steps",
  "ai",
] as const;
export type WorkKey = (typeof WORKS)[number];
export const WEEK = WORKS.length + 1;
export const STOPS = WORKS.length + 2;

/** The wall's radius, and the turn from one bay to the next (hall.py: R and STEP). */
export const RADIUS = 16;
export const BAY = 5 / 16;

/** The page is this many laps long and opens in the middle; while the visitor rests it goes back there unseen. */
export const LAPS = 60;
export const HOME = (LAPS / 2) * STOPS;

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
/** The stop, 0 to 9, at any place along the endless walk. */
export const lap = (p: number) => ((p % STOPS) + STOPS) % STOPS;
/** From stop `k` to place `p` the short way round. */
export const apart = (p: number, k: number) => {
  const d = lap(p - k);
  return d > STOPS / 2 ? d - STOPS : d;
};
/** The place nearest to `s` where stop `k` stands. */
export const nearest = (s: number, k: number) =>
  Math.round(s) - Math.round(apart(Math.round(s), k));

/** How much an exhibit slows the walk: at a stop the hall moves at this part of its usual pace. */
const LINGER = 0.4;
/** Where the walk is when the page has scrolled `s` stops. It never holds still and never goes on by itself. */
export const walked = (s: number) => s - ((1 - LINGER) * Math.sin(2 * Math.PI * s)) / (2 * Math.PI);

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
/** Each work's lowest and highest point, lettering included. */
const SPAN: Record<WorkKey, [number, number]> = {
  retrieval: [1.17, 2.5],
  spacing: [0.62, 2.6],
  review: [1.1, 2.62],
  mixed: [0.55, 2.95],
  feedback: [1.24, 2.6],
  tutoring: [0.62, 2.6],
  steps: [0.62, 2.62],
  ai: [0.62, 2.1],
};

/** Standing at stop `k` (0 to 9). */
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
    const [low, high] = k === WEEK ? [1.2, 2.9] : SPAN[WORKS[k - 1]];
    const [top, bottom] = room;
    const h = Math.max(2.12 / aspect, (high - low + 0.12) / (bottom - top));
    const middle = (low + high) / 2 + ((top + bottom) / 2 - 0.5) * h;
    return { turn, out: OUT, y: EYE, yaw: 0, tall: h / 2 / OUT, lift: (middle - EYE) / (h / 2) };
  }
  /* the exhibit's frame on the left, the frame its words hang in on the right */
  const h = Math.max(3.3, 5.1 / aspect);
  return {
    turn: turn + 1.08 / RADIUS,
    out: OUT,
    y: EYE,
    yaw: 0,
    tall: h / 2 / OUT,
    lift: (1.72 - EYE) / (h / 2),
  };
}

/*
 * The way in and out is the opening in the roof, a slot of sky beside the wall. A beam crosses it every quarter of a bay, and
 * the visitor passes in the middle between two, clear of the works, which stand to the left.
 */
/** From the wall, and along it from the middle of a bay: the middle of the gap (hall.py: SLOT, LEFT, WIDTH). */
export const GAP = { out: 0.75, along: 1.725 };
/** Above the roof, out of sight of it. */
const SKY = 11;
/** The fall itself in seconds, then the landing: knees bend, and the visitor steps back and looks up. */
const DROP = 1.135;
export const LAND = 2.35;
export const RISE = 1.1;

/** Under the gap, looking along the hall. */
const under = (bay: number, pose: Pose): Pose => ({
  ...pose,
  turn: bay * BAY + GAP.along / RADIUS,
  out: GAP.out,
  yaw: 1.3,
  tall: pose.tall * 1.3,
  lift: -0.25,
});
const mix = (a: Pose, b: Pose, t: number): Pose => ({
  turn: between(a.turn, b.turn, t),
  out: between(a.out, b.out, t),
  y: between(a.y, b.y, t),
  yaw: between(a.yaw, b.yaw, t),
  tall: between(a.tall, b.tall, t),
  lift: between(a.lift, b.lift, t),
});

/** `t` seconds after letting go above the roof; from LAND on, the visitor stands at `pose` in bay `bay`. */
export function landing(t: number, bay: number, pose: Pose): Pose {
  const here = mix(under(bay, pose), pose, smooth((t - DROP + 0.06) / (LAND - DROP + 0.06)));
  /* fast through the clouds, then slow enough to see the hall go by */
  if (t < DROP) return { ...here, y: Math.max(EYE, SKY - 6 * t - 2.7 * (1 - Math.exp(-t / 0.3))) };
  const s = t - DROP;
  /* the legs take it: quickly down, slowly up */
  const knees = 0.85 * Math.exp(-5.2 * s) * Math.sin(Math.min(Math.PI, 5.4 * s));
  return { ...here, y: EYE - knees };
}

/** `t` seconds after setting off: to the gap, a short crouch on the way, and up. */
export function rising(t: number, bay: number, pose: Pose): Pose {
  const here = mix(pose, under(bay, pose), smooth(t / 0.62));
  const crouch = 0.24 * Math.sin(Math.PI * clamp(t / 0.4));
  const up = Math.max(0, t - 0.28);
  return { ...here, y: Math.min(SKY, pose.y - crouch + 14.5 * up * up) };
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
  /* the way along follows the scroll; turning the head and stepping nearer ease in and out */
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
