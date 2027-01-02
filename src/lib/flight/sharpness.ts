/*
 * How many pixels a live landscape draws, worked out on the device while it runs: the site's valley
 * (lib/valley/engine.ts) and the places behind the portals (lib/places/stage.ts). Every so often one picture is
 * timed, and the next ones are drawn softer or sharper. A phone's graphics chip also has to scroll the page, at
 * up to 120 pictures a second, so a phone starts smaller and the landscape may only use a small share of each
 * moment; otherwise scrolling drags. A landscape that a page scrolls over may have a second level for while the page
 * moves (`moving`): fewer pixels and a much smaller share of each moment, each level finding its own size. A third is for a
 * part of it that costs more to draw (`over`: the valley's lake): it finds its size before it is seen (fit).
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

/** The most a browser with no graphics card is asked to draw. */
const SOFT_PIXELS = 200_000;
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

class Level {
  budget: number;
  readonly start: number;
  /* a timed picture waits for the graphics card, a small hitch: every 24 pictures while the budget is finding
     its level, every 120 once six timings in a row changed nothing (speed pass, 2026-12-03) */
  private every = 24;
  private steady = 0;
  private slow = 0;
  private fast = 0;
  private pictures = 0;

  constructor(
    private pace: Pace,
    soft: boolean
  ) {
    this.budget = soft ? Math.min(SOFT_PIXELS, pace.min) : pace.start;
    this.start = this.budget;
  }

  /** It already draws its fewest pixels, and its last timings were still too slow. */
  get strained(): boolean {
    return this.budget <= this.pace.min && this.slow >= 3;
  }

  private grew = false;
  /** One slow try has been let pass: the first may be slow only because the card has just woken up. */
  private woken = false;
  /** Draws one picture nobody sees and times it. True when this is the right number of pixels; if not, the next try has
   *  fewer, or more if it may `grow`. */
  fit(picture: () => void, grow: boolean): boolean {
    const t0 = performance.now();
    picture();
    const ms = performance.now() - t0;
    const { min, max, slowMs, fastMs } = this.pace;
    if (ms > slowMs && this.budget > min) {
      const { grew, woken } = this;
      this.woken = true;
      if (!woken) return false;
      this.budget = grew ? this.budget / 1.25 : Math.max(min, this.budget * 0.7);
      return grew;
    }
    if (!grow || ms >= fastMs || this.budget >= max) return true;
    this.grew = true;
    this.budget = Math.min(max, this.budget * 1.25);
    return false;
  }

  /** Draws one picture, timing it now and then. It takes more pixels up to `most`. */
  draw(picture: () => void, finish: () => void, most = this.pace.max) {
    if (++this.pictures % this.every !== 8) return picture();
    const t0 = performance.now();
    picture();
    finish();
    const ms = performance.now() - t0;
    const { min, slowMs, fastMs } = this.pace;
    this.slow = ms > slowMs ? this.slow + 1 : 0;
    this.fast = ms < fastMs ? this.fast + 1 : 0;
    const before = this.budget;
    if (this.slow >= 2 && this.budget > min) {
      this.budget = Math.max(min, this.budget * 0.7);
      this.slow = 0;
    } else if (this.fast >= 4 && this.budget < most) {
      this.budget = Math.min(most, this.budget * 1.25);
      this.fast = 0;
    }
    this.steady = this.budget === before && !this.slow ? this.steady + 1 : 0;
    this.every = this.steady >= 6 ? 120 : 24;
  }
}

export class Sharpness {
  readonly small: boolean;
  /** The picture scripts draw without a graphics card. */
  readonly soft: boolean;
  /** The page is moving over the landscape: a phone draws at its second level, if it has one. */
  moving = false;
  /** The part that costs more is in sight. */
  over = false;
  /** Something moves that must not be held up: no picture is timed, and nothing changes its size. */
  hold = false;
  /** The visitor is on the way: more pixels can wait until they stand, since room for them holds a picture up. */
  onWay = false;
  private rest: Level;
  private onMove: Level | null;
  private onOver: Level | null;

  /** A scene that costs less than a landscape may give a device more. */
  constructor(
    phone: Pace = PHONE,
    desk: Pace = DESK,
    phoneMoving?: Pace,
    over?: { phone: Pace; desk: Pace }
  ) {
    this.small = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 700;
    this.soft = softAsked();
    this.rest = new Level(this.small ? phone : desk, this.soft);
    this.onMove = this.small && phoneMoving ? new Level(phoneMoving, this.soft) : null;
    this.onOver = over ? new Level(this.small ? over.phone : over.desk, this.soft) : null;
  }

  private get level(): Level {
    return (this.over && this.onOver) || (this.moving && this.onMove) || this.rest;
  }
  /** Fewer pixels no longer help this device: whoever draws should draw less. */
  get strained(): boolean {
    return !this.soft && this.level.strained;
  }
  get budget(): number {
    return this.level.budget;
  }
  set budget(pixels: number) {
    this.level.budget = pixels;
  }

  /** The size in pixels for a canvas this big on the page. */
  target(canvas: HTMLCanvasElement): [number, number] {
    return this.sized(canvas, this.budget);
  }

  /** The same for the part that costs more, whether it is in sight or not. */
  targetOver(canvas: HTMLCanvasElement): [number, number] {
    return this.sized(canvas, (this.onOver ?? this.level).budget);
  }

  /** The largest it may be asked for next, here or over the part that costs more: whoever keeps room for that never makes
   *  new room on the way from one to the other. */
  targetMost(canvas: HTMLCanvasElement): [number, number] {
    const all = [this.level, this.rest, this.onOver].map((l) => l?.budget ?? 0);
    return this.sized(canvas, Math.max(...all));
  }

  private sized(canvas: HTMLCanvasElement, budget: number): [number, number] {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return [canvas.width, canvas.height];
    const scale = Math.min(Math.sqrt(budget / (w * h)), Math.min(devicePixelRatio || 1, 2));
    return [Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale))];
  }

  /** Draws one picture, timing it now and then. `finish` waits for the graphics card; gl.finish() does not wait in
   *  Safari or Chrome (measured 2026-12-29), reading a pixel back does (places/kit.ts, waitForCard). */
  draw(picture: () => void, finish: () => void) {
    if (this.hold) picture();
    else if (this.level === this.onOver)
      /* it has found its size out of sight (fit): while it is watched it only goes back up to where it began */
      this.level.draw(picture, finish, this.onOver.start);
    else this.level.draw(picture, finish, this.onWay && this.level === this.rest ? 0 : undefined);
  }

  /** Finds the size for the part that costs more, one try at a time: true once it is found. `picture` waits for the
   *  graphics card itself. `grow`: there is time to look for more pixels, not only for enough of them. */
  fit(picture: () => void, grow = true): boolean {
    return !this.onOver || this.soft || this.onOver.fit(picture, grow);
  }
}
