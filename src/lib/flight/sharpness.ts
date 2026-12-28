/*
 * How many pixels a live landscape draws, worked out on the device while it runs: the site's valley
 * (lib/valley/engine.ts) and the places behind the portals (lib/places/stage.ts). Every so often one picture is
 * timed, and the next ones are drawn softer or sharper. A phone's graphics chip also has to scroll the page, at
 * up to 120 pictures a second, so a phone starts smaller and the landscape may only use a small share of each
 * moment; otherwise scrolling drags.
 */

/** Where the pixel count starts, how far it may go either way, and how long one picture may take (slower than
 *  slowMs: fewer pixels; quicker than fastMs: more). */
export interface Pace {
  start: number;
  max: number;
  min: number;
  slowMs: number;
  fastMs: number;
}
const DESK: Pace = { start: 1_300_000, max: 3_000_000, min: 200_000, slowMs: 16, fastMs: 7 };
const PHONE: Pace = { start: 420_000, max: 900_000, min: 130_000, slowMs: 8, fastMs: 3.5 };

/** sessionStorage: "1" draws a landscape even with no graphics card (scripts/dev, tests). */
const SOFT_KEY = "karman:valley-soft";
export function softAsked(): boolean {
  try {
    return sessionStorage.getItem(SOFT_KEY) === "1";
  } catch {
    // storage blocked: an ordinary visit
    return false;
  }
}

export class Sharpness {
  readonly small: boolean;
  /** The picture scripts draw without a graphics card. */
  readonly soft: boolean;
  budget: number;
  private pace: Pace;
  /* a timed picture waits for the graphics card, a small hitch: every 24 pictures while the budget is finding
     its level, every 120 once six timings in a row changed nothing (speed pass, 2026-12-03) */
  private every = 24;
  private steady = 0;
  private slow = 0;
  private fast = 0;
  private pictures = 0;

  /** A scene that costs less than a landscape may give a device more. */
  constructor(phone: Pace = PHONE, desk: Pace = DESK) {
    this.small = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 700;
    this.pace = this.small ? phone : desk;
    this.soft = softAsked();
    this.budget = this.soft ? this.pace.min : this.pace.start;
  }

  /** The size in pixels for a canvas this big on the page. */
  target(canvas: HTMLCanvasElement): [number, number] {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return [canvas.width, canvas.height];
    const scale = Math.min(Math.sqrt(this.budget / (w * h)), Math.min(devicePixelRatio || 1, 2));
    return [Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale))];
  }

  /** Draws one picture, timing it now and then. `finish` waits for the graphics card. */
  draw(picture: () => void, finish: () => void) {
    if (++this.pictures % this.every !== 8) return picture();
    const t0 = performance.now();
    picture();
    finish();
    const ms = performance.now() - t0;
    const { min, max, slowMs, fastMs } = this.pace;
    this.slow = ms > slowMs ? this.slow + 1 : 0;
    this.fast = ms < fastMs ? this.fast + 1 : 0;
    const before = this.budget;
    if (this.slow >= 2 && this.budget > min) {
      this.budget = Math.max(min, this.budget * 0.7);
      this.slow = 0;
    } else if (this.fast >= 4 && this.budget < max) {
      this.budget = Math.min(max, this.budget * 1.25);
      this.fast = 0;
    }
    this.steady = this.budget === before && !this.slow ? this.steady + 1 : 0;
    this.every = this.steady >= 6 ? 120 : 24;
  }
}
