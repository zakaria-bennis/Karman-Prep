/*
 * The research gallery's floor plan (founder, 2026-12-24: a gallery you walk through, "both beautiful and easy to
 * navigate"): where the works hang, where the visitor stands for each, and the way between. Plain numbers, tested
 * without a graphics card. Meters; x runs along the hall, y is up, the wall with the works is z = 0 and the visitor
 * stands on its positive side, with the windows behind.
 */

/** One bay of the hall, and how far off the wall the windows are (scripts/dev/gallery/kit.py). */
export const PITCH = 6.4;
export const DEEP = 7.6;
/** Bay 0 is the entrance, 1 to 8 hold the works, 9 is empty and ends in the doorway. */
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
export const END_BAY = WORKS.length + 1;
/** Where a work's middle hangs along its bay. */
export const HANGS = { x: -1.35 };

/** The walk, in stops: 0 is the entrance, 1 to 8 the works; by OUT the visitor is through the doorway. */
export const OUT = WORKS.length + 1.35;
/** The hall gives way to the live valley over this last part of the walk. */
export const LEAVING = 0.3;

/** Where the visitor stands and looks. */
export interface Pose {
  x: number;
  y: number;
  z: number;
  /** 0 faces the works, positive turns toward the far end. Radians. */
  yaw: number;
  /** Half the picture's height at one meter away. */
  tall: number;
  /** The picture's middle above the eye, in half-heights: upright lines stay upright. */
  lift: number;
}

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
/** Slow away, slow to arrive, with no jolt at either end. */
export const glide = (t: number) => {
  const u = clamp(t);
  return u * u * u * (u * (u * 6 - 15) + 10);
};

/** True where the words stand below the work instead of beside it. */
export const stacked = (aspect: number) => aspect < 1.12;

/** The top and bottom of the room a work has when its words stand below it, as parts of the picture's height. */
export type Room = [number, number];

/** Each work's lowest and highest point, lettering included. */
const SPAN: Record<WorkKey, [number, number]> = {
  retrieval: [1.11, 2.59],
  spacing: [1.17, 2.53],
  review: [1.05, 2.59],
  mixed: [1.18, 2.4],
  feedback: [1.07, 2.65],
  tutoring: [1.2, 2.49],
  steps: [1.05, 2.42],
  ai: [0.9, 2.41],
};

/** Standing in front of work `k` (1 to 8). */
export function before(k: number, aspect: number, room: Room): Pose {
  const far = 5.6;
  const y = 1.62;
  if (stacked(aspect)) {
    const [low, high] = SPAN[WORKS[k - 1]];
    const [top, bottom] = room;
    const h = Math.max(2.16 / aspect, 1.6 / (bottom - top));
    const middle = (low + high) / 2 + ((top + bottom) / 2 - 0.5) * h;
    return {
      x: k * PITCH + HANGS.x,
      y,
      z: far,
      yaw: 0,
      tall: h / 2 / far,
      lift: (middle - y) / (h / 2),
    };
  }
  /* a little to the left and turned a little back: the pier at the end of the bay gives the wall its depth */
  const h = Math.max(3.5, 5.5 / aspect);
  return {
    x: k * PITCH - 0.42,
    y,
    z: far,
    yaw: 0.075,
    tall: h / 2 / far,
    lift: (1.5 - y) / (h / 2),
  };
}

/** Just inside, looking down the length of the hall. */
export function entrance(aspect: number): Pose {
  const narrow = stacked(aspect);
  return {
    x: -2.5,
    y: 1.62,
    z: narrow ? 4.1 : 4.9,
    yaw: narrow ? 1.33 : 1.02,
    tall: narrow ? 0.66 : 0.5,
    lift: narrow ? -0.04 : 0.1,
  };
}

/** The doorway stands where the next bay's pier would, half a pier in. */
export const DOOR_IN = 0.36;
const END = END_BAY * PITCH + PITCH / 2 - DOOR_IN;
/** In front of the doorway, and then in it. */
const DOOR: Pose = { x: END - 6.2, y: 1.62, z: 3.8, yaw: Math.PI / 2, tall: 0.42, lift: 0.12 };
const THROUGH: Pose = { ...DOOR, x: END - 0.9 };

const between = (a: number, b: number, t: number) => a + (b - a) * t;

/** How far the walk has come when the page has scrolled `s` stops: it lingers at every work, so there is time to
 *  read, and moves in the middle. */
export function walked(s: number): number {
  const last = WORKS.length;
  if (s >= last) return Math.min(OUT, s);
  const k = Math.floor(Math.max(0, s));
  return k + glide((s - k - 0.2) / 0.6);
}

/** Where a scroll that came to rest at `s` should finish, or null when that is a good place to stand: between two
 *  studies there is nothing to read, so the step is finished the way it was going. */
export function settled(s: number, forward: boolean): number | null {
  if (s <= 0 || s >= WORKS.length || Math.abs(s - Math.round(s)) <= 0.2) return null;
  return forward ? Math.ceil(s) : Math.floor(s);
}

/** Where the visitor is at `p` stops into the walk. */
export function stand(p: number, aspect: number, room: Room): Pose {
  const last = WORKS.length;
  if (p >= last) {
    const t = clamp((p - last) / (OUT - last));
    const from = before(last, aspect, room);
    /* turn first, then walk out through the doorway */
    const turn = smooth(t / 0.55);
    const walk = smooth(t);
    const x = between(from.x, THROUGH.x, walk * walk * 0.35 + walk * 0.65);
    return {
      x,
      y: DOOR.y,
      z: between(from.z, DOOR.z, turn),
      yaw: between(from.yaw, DOOR.yaw, turn),
      tall: between(from.tall, DOOR.tall, turn),
      lift: between(from.lift, DOOR.lift, turn),
    };
  }
  const k = Math.floor(Math.max(0, p));
  const t = clamp(p - k);
  const a = k === 0 ? entrance(aspect) : before(k, aspect, room);
  const b = before(k + 1, aspect, room);
  /* between two works the head turns a little down the hall, the way people walk */
  const look = k === 0 ? 0 : Math.sin(Math.PI * t) ** 2 * (stacked(aspect) ? 0.22 : 0.42);
  return {
    x: between(a.x, b.x, t),
    y: between(a.y, b.y, t),
    z: between(a.z, b.z, t),
    yaw: between(a.yaw, b.yaw, t) + look,
    tall: between(a.tall, b.tall, t),
    lift: between(a.lift, b.lift, t),
  };
}

/** How much of the hall still stands before the valley, 1 to 0. */
export const standing = (p: number) => 1 - smooth((p - (OUT - LEAVING)) / LEAVING);

/** How plainly the words of stop `k` show while the visitor is at `p`. */
export const spoken = (k: number, p: number) => 1 - smooth((Math.abs(p - k) - 0.08) / 0.24);

/** True while no window or doorway is in view, so the valley behind can rest. */
export const indoors = (p: number) => p > 0.97 && p < WORKS.length + 0.03;
