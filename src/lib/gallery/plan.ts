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
  /** 0 looks level, negative looks down. Radians. */
  pitch: number;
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
      pitch: 0,
    };
  }
  const turn = k * BAY;
  if (narrow) {
    const [low, high] = k === WEEK ? [1.2, 2.9] : SPAN[WORKS[k - 1]];
    const [top, bottom] = room;
    const h = Math.max(2.12 / aspect, (high - low + 0.12) / (bottom - top));
    const middle = (low + high) / 2 + ((top + bottom) / 2 - 0.5) * h;
    return {
      turn,
      out: OUT,
      y: EYE,
      yaw: 0,
      tall: h / 2 / OUT,
      lift: (middle - EYE) / (h / 2),
      pitch: 0,
    };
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
    pitch: 0,
  };
}

/*
 * The way in and out is through the clouds and the roof (founder, 2026-12-25: "falling down through the clouds and then
 * crashing into the ceiling ... there's actually debris, and then landing", short enough that it "doesn't actually make
 * the user wait too long"). The page the visitor comes from hangs high above the museum. They drop out of it looking
 * straight down, the round roof grows below them, it breaks, and they come down among its pieces and look up at the hall.
 * Leaving is the same way back: through the roof, looking down at what gets smaller, into the page they came from.
 */
/** The eye's height as it meets the roof; the hall's lower side of it, where the hole begins; how wide that is. */
export const ROOF = 5.2;
export const UNDER = 4.02;
export const HOLE = 1.5;
const PULL = 9.8;
/** Straight down, all but a little, and the wide view up there. */
const DOWN = -1.5;
const WIDE = 0.82;
/** Seconds in the air above the roof, each way, and the speed there, in meters a second. */
const SKY = { in: 0.86, out: 0.7, pace: 88 };
/** The page is gone, or back, in this part of a second. */
const PAGE = 0.3;
/** The roof takes the speed away; for a moment everything slows. */
const HIT = 5;
const SLOW = { for: 0.16, pace: 0.32 };
/** On the feet, until the knees are straight again. */
const KNEES = 0.6;
/** The crouch before the jump, and from there to the roof. */
const CROUCH = 0.16;
const JUMP = 0.42;
/** The ceiling bursts as the head comes this near. */
const HEAD = UNDER - 0.4;
/** How long the pieces take to float back and close the ceiling. */
export const MEND = 1.9;

/** One moment of the way. */
export interface Passage {
  pose: Pose;
  /** Above the roof, among the clouds. */
  sky: boolean;
  /** Seconds since the roof broke, in the pieces' own time; negative while it is whole. */
  broken: number;
  /** Seconds since the feet touched the floor; negative before. */
  floor: number;
  /** How much of the page is there: 1 all of it, 0 none. */
  page: number;
}

/** From the roof to the floor. */
const drop = (pose: Pose) => (Math.sqrt(HIT * HIT + 2 * PULL * (ROOF - pose.y)) - HIT) / PULL;
/** The pieces' own time, `t` seconds after the blow. */
const slowed = (t: number) =>
  t < 0 ? t : t < SLOW.for ? t * SLOW.pace : t - SLOW.for * (1 - SLOW.pace);
const touches = (pose: Pose) => SKY.in + drop(pose) + SLOW.for * (1 - SLOW.pace);

export const landed = (pose: Pose) => touches(pose) + KNEES;
export const risen = (_: Pose) => CROUCH + JUMP + SKY.out;

/** Between looking down from the sky (0) and standing in the hall (1). */
const facing = (pose: Pose, y: number, e: number): Pose => ({
  ...pose,
  y,
  pitch: DOWN * (1 - e),
  tall: between(WIDE, pose.tall, e),
  lift: pose.lift * e,
});

/** `t` seconds after the page lets go; the visitor ends up standing at `pose`. */
export function landing(t: number, pose: Pose): Passage {
  const broken = slowed(t - SKY.in);
  const floor = t - touches(pose);
  let y: number;
  if (broken < 0) y = ROOF + (SKY.in - t) * SKY.pace;
  else if (floor < 0) y = ROOF - HIT * broken - (PULL * broken * broken) / 2;
  else {
    /* the legs take it: quickly down, softly up */
    const u = clamp(floor / KNEES);
    y = pose.y - 0.42 * Math.sin(Math.PI * Math.pow(u, 0.62)) * (1 - u);
  }
  const e = smooth((t - SKY.in - 0.1) / (landed(pose) - SKY.in - 0.22));
  return { pose: facing(pose, y, e), sky: broken < 0, broken, floor, page: 1 - clamp(t / PAGE) };
}

/** `t` seconds after setting off: a short crouch, one jump through the ceiling, and up through the clouds. */
export function rising(t: number, pose: Pose): Passage {
  const up = t - CROUCH;
  const out = up - JUMP;
  const broken = up - JUMP * Math.pow((HEAD - pose.y) / (ROOF - pose.y), 1 / 1.6);
  let y: number;
  if (up < 0) y = pose.y - 0.16 * Math.sin((Math.PI * t) / CROUCH);
  else if (out < 0) y = pose.y + (ROOF - pose.y) * Math.pow(up / JUMP, 1.6);
  else {
    /* the speed of the jump grows into the speed of the sky */
    const from = (1.6 * (ROOF - pose.y)) / JUMP;
    const u = Math.min(out, SKY.out);
    y = ROOF + from * u + ((SKY.pace * 1.7 - from) * u * u) / (2 * SKY.out);
  }
  const e = 1 - smooth(t / (CROUCH + JUMP));
  return {
    pose: facing(pose, y, e),
    sky: out >= 0,
    broken,
    floor: -1,
    page: clamp((t - risen(pose) + PAGE) / PAGE),
  };
}

/** Landed: the pieces float back up and the ceiling is whole again. How far into their fall they are, `t` seconds on. */
export const mending = (t: number, fell: number) => fell * (1 - smooth(t / MEND));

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
    pitch: 0,
  };
}
