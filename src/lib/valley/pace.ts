/*
 * How sharp the valley and its lake are drawn, and how long one picture may take (flight/sharpness.ts).
 */
import type { Pace } from "@/lib/flight/sharpness";
import { smooth } from "./lake/shape";

/** A resting phone draws 20 pictures a second, so each has time for the full 900,000 pixels every phone reached before;
 *  one that is scrolling gets the third. */
export const PHONE: Pace = { start: 900_000, max: 900_000, min: 420_000, slowMs: 28, fastMs: 16 };
export const DESK: Pace = {
  start: 1_300_000,
  max: 3_000_000,
  min: 200_000,
  slowMs: 18,
  fastMs: 13,
};
export const PHONE_MOVING: Pace = {
  start: 300_000,
  max: 420_000,
  /* below this a picture is softer and hardly quicker: its shapes cost the rest (2.4 ms here, 2.1 at 130,000) */
  min: 260_000,
  slowMs: 4.5,
  fastMs: 2.5,
};
/** Over the lake every picture counts, and the page and the browser need the card too: half of one picture of the screen
 *  is the most it may take, or the word comes up in steps. */
export const LAKE = {
  phone: { start: 600_000, max: 900_000, min: 260_000, slowMs: 7, fastMs: 3 },
  desk: { start: 1_300_000, max: 3_000_000, min: 200_000, slowMs: 8, fastMs: 4 },
};

/** The share of its pixels the valley keeps while the view rushes by, at so many screens of the page a second: all of them
 *  on a slow scroll, where the eye follows, and fewer the faster it goes. It changes little by little, so there is no
 *  moment at which the picture turns sharp. `down`: how far the camera has come to the lake, 0 to 1. It has them all back
 *  when the first letter comes up. */
export const inMotion = (screens: number, down: number) => {
  const least = Math.min(1, Math.max(0.4, 1.25 - 0.4 * screens));
  return least + (1 - least) * smooth(Math.min(1, Math.max(0, (down - 0.25) / 0.35)));
};
