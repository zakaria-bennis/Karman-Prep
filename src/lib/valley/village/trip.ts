// The camera's visit to our cabin, moment by moment: down from the home page's view, then at rest, with birds passing
// now and then. When it draws is the engine's business (../engine.ts); the way itself is way.ts.
import type { Visit } from "../scene";
import { AT_PANE, SECONDS, ease, resting, wayTo, type Page, type View, type Way } from "./way";

/** The birds set out from beyond the window's left edge as the camera comes to rest, cross, and come again. They are
 *  counted from the middle of the window, so they start below zero. */
const BIRDS_FROM = -2.4;
const BIRDS_CROSS = 14;
const BIRDS_EVERY = 38;
/** Held still, the birds hang here. */
const BIRDS_STILL = 2.8;
/** The shade behind the words begins to turn from snow to room this long before the pane, so none of the snow's white
 *  hangs in the room (cabin.css fades it as long). Seconds. */
const TURN_AHEAD = 0.35;

export class Trip {
  /** Seconds since it set out. */
  private gone: number;
  private aspect = 0;
  private way: Way | null = null;

  constructor(
    private page: Page,
    private from: () => View,
    fly: boolean
  ) {
    this.gone = fly ? 0 : SECONDS[page];
  }

  get flying(): boolean {
    return this.gone < SECONDS[this.page];
  }

  /** Moves on. True for the one step that comes up to the window. */
  step(dt: number): boolean {
    const pane = this.page === "in" ? AT_PANE * SECONDS.in - TURN_AHEAD : Infinity;
    const before = this.gone < pane;
    this.gone += dt;
    return before && this.gone >= pane;
  }

  /** To one exact moment, for the picture scripts. */
  at(seconds: number) {
    this.gone = seconds;
  }

  /** Straight to rest, with the birds where they hang while nothing may move. Let go, they fly on from there. True when
   *  that takes it past the window. */
  end(): boolean {
    const rest = SECONDS[this.page] + BIRDS_STILL - BIRDS_FROM;
    const inside = this.step(Math.max(0, rest - this.gone));
    this.gone = rest;
    return inside;
  }

  now(aspect: number): Visit {
    const { page } = this;
    if (aspect !== this.aspect) {
      this.aspect = aspect;
      this.way = null;
    }
    const over = this.gone - SECONDS[page];
    if (over >= 0) {
      const since = over % BIRDS_EVERY;
      const birds = since < BIRDS_CROSS ? since + BIRDS_FROM : null;
      return { view: resting(page, aspect), lifted: 1, birds };
    }
    this.way ??= wayTo(page, this.from(), aspect);
    const t = this.gone / SECONDS[page];
    return { view: this.way(t), lifted: ease((t - 0.05) / 0.4), birds: null };
  }
}
