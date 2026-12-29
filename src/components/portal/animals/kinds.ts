// What an animal is made of. Each has its own anatomy and its own way of showing a feeling (founder, 2026-12-25); what they
// share is only this: a head that turns, the sixteen moments of the app, and the four places a thing is worn.
import type { Feeling } from "@/components/portal/karman/acts";
import type { Turn, V3 } from "./solid";

export type { Feeling };
export type Slot = "head" | "eyes" | "neck" | "side";

/** How a head is held. Every animal adds its own: tufts and feathers, a throat, a tongue. */
export type Held = {
  x: number;
  y: number;
  roll: number;
  yaw: number;
  pitch: number;
  size: number;
  sx: number;
  sy: number;
  /** The upper lids, 0 open to 1 shut. */
  lidL: number;
  lidR: number;
  /** Eyes shut in a smile. */
  smile: number;
  /** Eyes full for someone else, 0 to 1: a line of light along the lower lid. */
  well: number;
};

export type Ease = "back" | "out" | "io";
export type Act<P extends Held> = {
  seconds: number;
  /** The moment that shows the feeling best: what a student who asked for less motion sees, held still. */
  held: number;
  /** When it starts, how long it takes, the pose, and how it arrives ("back" goes a little past and settles). */
  keys: [at: number, takes: number, pose: Partial<P>, ease?: Ease][];
  moves?(t: number, p: P): void;
  blinks?: number[];
  /** A slow blink: down, a moment of trust, and up. */
  slow?: number[];
};

/** Things that lag behind the head and swing on: the tip of a hat, the ends of a scarf, and the animal's own. */
export type Lag = { hat: number; tails: number; own: number[] };
export const NO_LAG: Lag = { hat: 0, tails: 0, own: [0, 0, 0, 0] };

/** One worn thing as drawn: what is behind the head, what is before it, and where it darkens the animal. */
export type Worn = { behind: string; front: string; shade: string };
/** Where things sit on a head, measured on its own points as it is held now (an eye can rise, a throat can swell). */
export type Fit = {
  /** Where a hat's foot is, how far it is tipped back and leaned to a side, how large it is, and how far its brim reaches. */
  hat: { at: V3; tip: number; lean: number; wide: number; brim: number };
  /** The middle of each lens, how large, how far the frame bends round the face; and from there, the arm back along the
   *  head and the bridge up to the middle. */
  eyes: {
    x: number;
    y: [number, number];
    z: number;
    r: number;
    bend: number;
    arm: V3[];
    bridge: V3[];
  };
  neck: { wide: number; deep: number; y: number };
};
export type On = { turn: Turn; neck: Turn; yaw: number; lag: Lag; id: string; fit: Fit };
/** Makes a worn thing as a solid on the head's own points. */
export type Make = (on: On) => Worn;
/** A hat needs only the head it is on, so Karman can wear it too (karman/hat.ts). */
export type OnHead = Pick<On, "turn" | "lag" | "id"> & { fit: Pick<Fit, "hat"> };
export type MakeHat = (on: OnHead) => Worn;
export type Solids = Partial<Record<Slot, Make>>;
/** Where it wears something, flat or solid: its ears make room for a hat, its lashes for glasses. */
export type Has = Partial<Record<Slot, boolean>>;

/** One picture of an animal, back to front. The spaces between are for things worn that are still flat drawings. */
export type Drawn = {
  /** What hangs from its head behind the things round its neck: a stag's mane. */
  mane?: string;
  neckAt: string;
  neck: string;
  /** The shadow of the head on what is round the neck. */
  chin: string;
  headAt: string;
  skull: string;
  body: string;
  /** What of the animal stands before a hat: a frog's eyes. */
  over: string;
  eyes: string;
  hat: string;
  /** Where a flat drawing's plane lies, for each place. */
  plane: Record<Slot, string>;
};

/** Blowing on the embers of a streak (flame/FreeDay.tsx), each from 0 to 1. */
export type Blow = {
  inhale: number;
  breath: number;
  worried: number;
  startled: number;
  glad: number;
  blink: number;
};

export type Animal<P extends Held = Held> = {
  rest: P;
  acts: Record<Feeling, Act<P>>;
  /** What never shows when a feeling is held still: things that only make sense in flight. */
  still?: Partial<P>;
  /** What sets its own loose parts swinging, how stiff they are and how soon they calm. */
  loose: { push(by: Held): number; stiff: number; calm: number }[];
  /** From back to front, after the body: its own `over`, and what is worn at each place. */
  order: (Exclude<Slot, "neck"> | "over")[];
  /** Flat things that go round the whole head, by name: they stay before its `over`, not behind it. */
  round?: string[];
  draw(p: P, lag: Lag, worn: Solids, id: string, has?: Has): Drawn;
  blowing(b: Blow): Partial<P>;
};
