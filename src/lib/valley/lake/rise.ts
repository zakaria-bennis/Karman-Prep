/*
 * When the word in the footer's lake comes up, and how it goes (founder, 2026-12-31: "the logo would appear before the
 * animation … very choppy and not continuous or fluid if a user scrolls down fast or slow"). Only numbers: lake.ts
 * moves the letters by them.
 *
 * - The word is under the water until the place where it stands is on the screen, so the whole rise is seen.
 * - Once it has begun it goes on to its end, whichever way the page moves.
 * - It goes back under only when its place has left the screen, all of it at once, and then starts from nothing.
 */
import { smooth } from "./shape";

/** The letters come up one after another: seconds between two, and for one. */
const NEXT = 0.13;
const RISE = 1.65;
export const RISEN = NEXT * 5 + RISE;
/** Seconds for the word to go back under. */
const SINK = 0.4;
/** Where the foot of the word is on the page, in screens from the top: it comes up once this is in view, and goes when it
 *  is this far below. */
const SEEN = 0.95;
const GONE = 1.1;
/** A picture that was late moves the letters no further than this, so they never leap. */
const MOST = 1 / 24;
/** The most of the page left below, in screens, that still carries the word with it: past this it is out of sight. */
const CARRIED = 0.36;
/** Seconds for the picture to take hold of the page once the word comes up. */
const HOLD = 0.6;

const clamp = (v: number) => Math.min(1, Math.max(0, v));

export class Rise {
  /** Seconds into the rise. */
  private at = 0;
  /** How far the whole word has gone back under, 0 to 1. */
  private sunk = 0;
  private phase: "under" | "up" | "leaving" = "under";
  /** How firmly the picture moves with the page, 0 to 1. */
  private hold = 0;

  /** Goes on by `dt` seconds. `foot`: where the foot of the word is on the page, in screens from the top. `there`: the
   *  camera is over the lake. */
  step(dt: number, foot: number, there: boolean) {
    const by = Math.min(dt, MOST);
    if (this.phase === "under" && there && foot <= SEEN) this.phase = "up";
    if (this.phase === "up" && foot >= GONE) this.phase = "leaving";
    if (this.phase === "up") this.at = Math.min(RISEN, this.at + by);
    if (this.phase === "leaving") {
      this.sunk = Math.min(1, this.sunk + by / SINK);
      if (this.sunk === 1) this.under();
    }
    this.hold = clamp(this.hold + (this.phase === "up" ? by : -by) / HOLD);
  }

  /** The word simply stands: nothing may move. */
  stand() {
    this.at = RISEN;
    this.sunk = 0;
    this.phase = "up";
    this.hold = 1;
  }

  /** Nothing of it is above the water. */
  under() {
    this.at = this.sunk = 0;
    this.phase = "under";
  }

  /** The camera has left the lake. */
  reset() {
    this.under();
    this.hold = 0;
  }

  /** True while a letter is on its way. */
  get moving(): boolean {
    return this.phase === "leaving" || (this.phase === "up" && this.at < RISEN);
  }

  /** True once every letter stands. */
  get up(): boolean {
    return this.phase === "up" && this.at === RISEN;
  }

  /** How far letter `i` is into its own rise, 0 to 1. */
  letter(i: number): number {
    return clamp((this.at - i * NEXT) / RISE);
  }

  /** How far out of the water a letter stands, 0 to 1 (a little over 1 on the way), `r` into its rise. */
  height(r: number): number {
    return 1 - (1 - r) ** 3 + 0.05 * Math.sin(r * Math.PI * 2.2) * (1 - r) - smooth(this.sunk);
  }

  /** How brightly they shine, 0 to 1: the light comes on as they stand up out of the water. */
  get light(): number {
    return smooth(clamp((this.at / RISEN - 0.35) / 0.65)) * (1 - smooth(this.sunk));
  }

  /** How much of the page the picture takes as left below. While the word stands, what is really left, so it keeps its
   *  place among the links. Before and after, where the camera is on its way down: a quick scroll then never throws the
   *  whole picture down the screen and back. */
  left(page: number, camera: number): number {
    const near = Math.min(page, CARRIED);
    const free = Math.max(camera, near);
    return free + (near - free) * smooth(this.hold);
  }
}
