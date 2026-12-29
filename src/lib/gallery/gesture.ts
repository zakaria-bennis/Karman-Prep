/*
 * One gesture, one step, on or back (founder, 2026-12-28: "each swipe or scroll should take you to the next exhibit", and
 * nobody can "just zoom past exhibits"). However long a flick, a trackpad's momentum or a held key goes on, it counts once. Plain
 * numbers, tested without a browser; Gallery.tsx hands the events over.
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

/** One finger from the moment it comes down until it lifts: up or to the left is forward. */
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
