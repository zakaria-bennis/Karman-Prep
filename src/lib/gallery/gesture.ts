/*
 * One gesture, one step, on or back (founder, 2026-12-28: "each swipe or scroll should take you to the next exhibit", and
 * nobody can "just zoom past exhibits"). However long a flick, a trackpad's momentum or a held key goes on, it counts once.
 * A finger that goes sideways takes the hall along with it (Slide; founder, 2026-12-31: "almost like they were sliding to
 * see the next museum piece"). Plain numbers, tested without a browser; Gallery.tsx hands the events over.
 */

/** 1 on to the next exhibit, -1 back to the one before, 0 nothing. */
export type Step = -1 | 0 | 1;

/** A wheel this long still has begun a new gesture, in milliseconds. */
const PAUSE = 160;
/** Less than this many pixels is a brush of the trackpad. */
const TOUCHED = 4;

/** Wheel events come in a stream: a notch or two of a mouse, or a flick of the trackpad with a second of momentum. */
export class Wheel {
  private last = -Infinity;
  private sum = 0;
  private counted = false;
  private peak = 0;
  private low = Infinity;
  private rising = 0;

  private fresh() {
    this.sum = this.peak = this.rising = 0;
    this.low = Infinity;
    this.counted = false;
  }

  /** `d` pixels of the wheel at `now`, forward or back; `held`: when the page was last too busy to answer. */
  turn(d: number, now: number, held = -Infinity): Step {
    const size = Math.abs(d);
    const gap = now - this.last;
    const late = held >= this.last;
    this.last = now;
    /* the events of a busy moment come late and all in one: still the same flick */
    if (late && this.counted && gap < 1500) return 0;
    if (gap > PAUSE) this.fresh();
    /* the other way round is another gesture */
    if (this.sum * d < 0 && size >= TOUCHED) this.fresh();
    this.sum += d;
    if (this.counted) {
      /* momentum only ever dies down: once it has, a flick on top of it swells again */
      if (this.low < this.peak / 2 && size > this.low * 2.2 && size - this.low > 6) this.rising++;
      else {
        this.rising = 0;
        this.low = Math.min(this.low, size);
      }
      if (this.rising < 2) {
        if (size > this.peak) {
          this.peak = size;
          this.low = size;
        }
        return 0;
      }
      this.fresh();
      this.sum = d;
    }
    if (Math.abs(this.sum) < TOUCHED) return 0;
    this.counted = true;
    this.peak = this.low = size;
    return this.sum > 0 ? 1 : -1;
  }
}

/** A finger has to go this far for a step. */
const SWIPE = 22;

/** One finger from the moment it comes down until it lifts, where it does not take the hall along: up or to the left is
 *  forward. */
export class Swipe {
  private from: [number, number] | null = null;

  /** Two fingers are a pinch, not a swipe. */
  down(x: number, y: number, fingers: number) {
    this.from = fingers === 1 ? [x, y] : null;
  }
  move(x: number, y: number): Step {
    if (!this.from) return 0;
    const dx = this.from[0] - x;
    const dy = this.from[1] - y;
    const far = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    if (Math.abs(far) < SWIPE) return 0;
    this.from = null;
    return far > 0 ? 1 : -1;
  }
}

/** A finger that has gone this far, more to a side than up or down, has the hall. */
const TAKES = 8;
/** Let go of beyond this part of the way, the hall goes on by itself; and it does for a finger this fast, in stops a second. */
const ENOUGH = 0.18;
const FLICK = 0.9;
/** The finger's speed is that of its last moments, in milliseconds; one that has rested this long has none. */
const LATELY = 90;
const RESTED = 70;
/** How far past either end the hall gives way, in stops. */
const GIVES = 0.22;

/** What becomes of a finger: nothing yet, it has the hall, or it is someone else's (the words' own scroll, a pinch). */
export type Grip = "wait" | "slides" | "no";

/** Where the hall goes when the finger leaves it, and how fast it is then, in stops a second. */
export interface Release {
  goal: number;
  pace: number;
  /** Pulled on past the last exhibit: the way out. */
  out: boolean;
}

/** One finger on the hall, sideways: the wall stays under it, whatever the walk was doing when it came down. */
export class Slide {
  private grip: Grip = "no";
  private from: [number, number] = [0, 0];
  private start = 0;
  private x = 0;
  private stride = 1;
  private lately: [number, number][] = [];

  constructor(readonly last: number) {}

  /** `p`: where the walk is; `stride`: the pixels from one exhibit to the next. */
  down(x: number, y: number, now: number, fingers: number, p: number, stride: number) {
    this.grip = fingers === 1 ? "wait" : "no";
    this.from = [x, y];
    this.x = x;
    this.start = p;
    this.stride = stride;
    this.lately = [[now, x]];
  }

  move(x: number, y: number, now: number): Grip {
    if (this.grip === "wait") {
      const [dx, dy] = [Math.abs(x - this.from[0]), Math.abs(y - this.from[1])];
      if (Math.max(dx, dy) < TAKES) return "wait";
      this.grip = dx > dy ? "slides" : "no";
      /* from here on, so that the wall does not jump by what it took to tell */
      this.from[0] = x;
    }
    if (this.grip === "slides") {
      this.x = x;
      this.lately.push([now, x]);
      while (now - this.lately[0][0] > LATELY && this.lately.length > 2) this.lately.shift();
    }
    return this.grip;
  }

  /** Where the finger has the hall; past the first and the last stop it gives way less and less. */
  get place(): number {
    const p = this.pulled;
    const over = p < 0 ? p : Math.max(0, p - this.last);
    return p - over + (GIVES * over) / (GIVES + Math.abs(over));
  }

  private get pulled(): number {
    return this.start + (this.from[0] - this.x) / this.stride;
  }

  private speed(now: number): number {
    const [first, end] = [this.lately[0], this.lately[this.lately.length - 1]];
    const long = end[0] - first[0];
    if (long < 1 || now - end[0] > RESTED) return 0;
    return ((first[1] - end[1]) / this.stride / long) * 1000;
  }

  /** The finger lifts. Null when it never had the hall. */
  up(now: number): Release | null {
    if (this.grip !== "slides") return null;
    this.grip = "no";
    const { pulled: p, start, last } = this;
    const speed = this.speed(now);
    const on = Math.abs(speed) > FLICK ? speed > 0 : p > start;
    const need = Math.abs(speed) > FLICK ? 0.01 : ENOUGH;
    const to = on ? Math.floor(p + 1 - need) : Math.ceil(p - 1 + need);
    /* one exhibit at a time, from the one that was nearest when the finger came down */
    const base = Math.round(start);
    const goal = Math.min(Math.max(to, base - 1, 0), base + 1, last);
    const out = base === last && on && p - last > (need < ENOUGH ? 0.12 : 0.35);
    return { goal, pace: p < 0 || p > last ? 0 : speed, out };
  }
}

/** What a key asks for; a key held down asks once. */
export function pressed(e: {
  key: string;
  shiftKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  ctrlKey: boolean;
}): Step {
  if (e.altKey || e.metaKey || e.ctrlKey) return 0;
  if (e.key === " ") return e.shiftKey ? -1 : 1;
  if (["ArrowRight", "ArrowDown", "PageDown"].includes(e.key)) return 1;
  if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) return -1;
  return 0;
}

/** What a step comes to: a new move, the way out past the last exhibit, or nothing. */
export type Move = "walk" | "out" | null;

/** Where the walk is going, from the opening (0) to the last exhibit. A step asked for early in a move is part of the same
 *  impatience and is let go; one asked for later is kept, and made as the visitor arrives. Before the opening there is
 *  nothing; past the last exhibit is the way out, for a visitor who stands there: nobody is swept past it. */
export class Steps {
  private kept: Step = 0;
  constructor(
    readonly last: number,
    public goal = 0
  ) {}

  /** `left`: how much of the last step is still to go, 0 to 1. */
  ask(step: Step, left: number): Move {
    if (!step || this.goal + step < 0) return null;
    if (left > 0.1) {
      if (left < 0.5 && this.goal + step <= this.last) this.kept = step;
      return null;
    }
    return this.make(step);
  }

  /** Called as the walk goes on. True when the kept step begins. */
  arrive(left: number): boolean {
    if (!this.kept || left > 0.1) return false;
    return this.make(this.kept) === "walk";
  }

  to(goal: number) {
    this.goal = goal;
    this.kept = 0;
  }

  private make(step: Step): Move {
    const out = this.goal + step > this.last;
    this.to(out ? this.last : this.goal + step);
    return out ? "out" : "walk";
  }
}
