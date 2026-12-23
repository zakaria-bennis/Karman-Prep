/*
 * The slow travel every place shares, like a screensaver: the view eases forward into the land, turns a little to
 * one side, comes back, and turns to the other. About two and a half minutes there and back. It begins halfway in,
 * on the still picture, so a page is moving within its first seconds and nothing jumps when the place appears.
 */
/** The founder approved this speed on 2026-12-23. */
const THERE_AND_BACK_S = 150;
/** Seconds the first push takes: from rest, never a start you can see. */
const SET_OFF_S = 3;

export interface Glide {
  /** How far into the land, 0 to 1; the still picture is at one half. */
  ahead: number;
  /** To the left or right, -1 to 1, and up or down. Never more than `ahead`: further back there is no room. */
  side: number;
  up: number;
}

export function glide(time: number): Glide {
  const t = time - SET_OFF_S * (1 - Math.exp(-time / SET_OFF_S));
  const a = (t / THERE_AND_BACK_S) * Math.PI * 2;
  const ahead = (1 + Math.sin(a)) / 2;
  // slower than the way there and back, so each trip leans another way
  return { ahead, side: Math.sin(a * 0.62) * ahead, up: Math.sin(a * 0.41) * ahead };
}

/** How far the view turns to a side, in pictures, and how much less of the picture is seen all the way in. */
const TURN = 0.028;
const CLOSER = 0.085;

/** What part of the picture is seen: its middle, right and down from the picture's own, then its share. `room` is
 *  the share furthest back. The lens follows the feet: far land comes closer too, and the view turns as it walks. */
export const framing = ({ ahead, side, up }: Glide, room: number): [number, number, number] => [
  side * TURN,
  -up * TURN * 0.4,
  room - ahead * CLOSER,
];
