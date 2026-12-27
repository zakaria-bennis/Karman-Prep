// How Karman holds his face at one moment. Everything is measured on his own grid (viewBox -60 -112 120 128),
// and REST is the face he has everywhere on the site when he is not acting (Fox.tsx).

export type Pose = {
  /** Where his head is, and how it is turned: `yaw` to the viewer's right, `pitch` up, `roll` clockwise. */
  x: number;
  y: number;
  roll: number;
  yaw: number;
  pitch: number;
  size: number;
  /** Squash and stretch. */
  sx: number;
  sy: number;
  /** Each ear, in degrees: out and down is more, in and up is less. */
  earL: number;
  earR: number;
  earTall: number;
  /** How open each eye is, how far its lids have come (from above, from below), and how the upper one leans. */
  openL: number;
  openR: number;
  lidUp: number;
  lidLow: number;
  lidTilt: number;
  eyes: number;
  shine: number;
  /** 0 open, 1 smiling shut, 2 sleeping shut, 3 squeezed shut. `shutL` and `shutR` shut one eye alone. */
  shut: number;
  shutL: number;
  shutR: number;
  lookX: number;
  lookY: number;
  /** His brows: how much they show, how high, how they slant (in and down is more), and each one's own lift. */
  brows: number;
  browUp: number;
  browSlant: number;
  browL: number;
  browR: number;
  mouthWide: number;
  smile: number;
  mouthOpen: number;
  mouthX: number;
  mouthTilt: number;
  /** A crooked little line of a mouth, for not knowing. */
  crook: number;
  blush: number;
  cheeks: number;
  /** A drop of sweat on its way down, 0 to 1. */
  sweat: number;
};

export const REST: Pose = {
  x: 0,
  y: 0,
  roll: 0,
  yaw: 0,
  pitch: 0,
  size: 1,
  sx: 1,
  sy: 1,
  earL: 0,
  earR: 0,
  earTall: 1,
  openL: 1,
  openR: 1,
  lidUp: 0,
  lidLow: 0,
  lidTilt: 0,
  eyes: 1,
  shine: 0,
  shut: 0,
  shutL: 0,
  shutR: 0,
  lookX: 0,
  lookY: 0,
  brows: 0,
  browUp: 0,
  browSlant: 0,
  browL: 0,
  browR: 0,
  mouthWide: 4,
  smile: 3,
  mouthOpen: 0,
  mouthX: 0,
  mouthTilt: 0,
  crook: 0,
  blush: 0.55,
  cheeks: 1,
  sweat: 0,
};

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** 0 before `a`, 1 after `b`, easing between. */
export const ramp = (a: number, b: number, t: number) => {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
/** 1 between `a` and `b`, easing in and out over `r`. */
export const span = (t: number, a: number, b: number, r = 0.2) =>
  ramp(a, a + r, t) * (1 - ramp(b - r, b, t));
/** A hop up of `h`, starting at `a` and landing `d` later. */
export const hop = (t: number, a: number, d: number, h: number) => {
  const u = (t - a) / d;
  return u <= 0 || u >= 1 ? 0 : -h * 4 * u * (1 - u);
};
/** A swing back and forth, `hz` times a second. */
export const wave = (t: number, hz: number) => Math.sin(t * Math.PI * 2 * hz);
