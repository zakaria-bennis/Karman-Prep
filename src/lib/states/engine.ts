/*
 * When a state's scene is drawn, and how sharply (the scene itself: florida/scene.ts). It lies over the site's
 * own valley (lib/valley) and gives way to it as the page ends, so every state page arrives in Karman's world.
 *
 * - Scrolling moves the view with a little weight. The page's empty stretch (`rise`) is where the scene opens
 *   onto the valley.
 * - While the scene covers the valley the valley holds still, and once it is gone the scene stops drawing: one
 *   moving picture at a time (lib/flight/hold.ts).
 * - The mode is read from the page, night in dark mode and day in light mode, and turns over a second and a half.
 * - Held still (reduced motion, or the footer's button): nothing drifts; the view steps between a few stops down
 *   the page, each change a short fade.
 * - It draws softer by itself on a slow device, stops when the tab is hidden, and holds its last frame while the
 *   page is pinched bigger.
 */
import { behind, cover, onLayers, onZoom, zoomed } from "@/lib/flight/hold";
import { Sharpness } from "@/lib/flight/sharpness";
import type { StateScene } from "./scene";

export interface WorldOptions {
  /** The empty stretch near the end of the page over which the scene gives way to the valley. */
  rise: HTMLElement;
  still: () => boolean;
  night: () => boolean;
  /** The first picture is on the canvas. */
  onReady: () => void;
  /** The top of the page is out of the water, in the valley's air (true), or back under. */
  onAbove: (above: boolean) => void;
}

const MOVING_MS = 1000 / 60;
const DRIFT_MS = 1000 / 30;
const TURN_MS = 1500;
const STOPS = 4;
const STILL_TIME = 40;
/** How far through the rise the menu comes out of the scene. */
const ABOVE = 0.2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** How far down the page, up to the empty stretch, and how far through it. */
export function whereNow(rise: HTMLElement): { p: number; rise: number } {
  const box = rise.getBoundingClientRect();
  const start = box.top + scrollY - innerHeight;
  return {
    p: start > 0 ? clamp(scrollY / start) : 0,
    rise: clamp((innerHeight - box.top) / Math.max(1, box.height)),
  };
}

export class World {
  private stop = new AbortController();
  private raf = 0;
  private last = 0;
  private ready = false;
  private p = -1;
  private rise = 0;
  private night: number;
  private turn: { from: number; to: number; at: number } | null = null;
  private lean: [number, number] = [0, 0];
  private pointer: [number, number] = [0, 0];
  private shown = "";
  private fading = false;
  private frozen = false;
  private uncover: (() => void) | null = null;
  private above = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private scene: StateScene,
    private sharp: Sharpness,
    private o: WorldOptions
  ) {
    this.night = o.night() ? 1 : 0;
    const { signal } = this.stop;
    const wake = () => this.wake();
    for (const type of ["scroll", "resize"] as const)
      addEventListener(type, wake, { passive: true, signal });
    document.addEventListener("visibilitychange", wake, { signal });
    onZoom(wake, signal);
    signal.addEventListener("abort", onLayers(wake));
    canvas.addEventListener("webglcontextrestored", wake, { signal });
    addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "mouse")
          this.pointer = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
      },
      { passive: true, signal }
    );
    /* for the picture scripts: draw one exact moment and hold it */
    (window as unknown as { __world?: unknown }).__world = (
      p: number | null,
      rise = 0,
      night = 0,
      time = STILL_TIME
    ) => {
      this.frozen = p !== null;
      if (p !== null) this.draw(p, rise, night, time);
      else this.wake();
    };
    this.wake();
  }

  wake() {
    if (!this.raf) this.raf = requestAnimationFrame(this.frame);
  }

  dispose() {
    this.stop.abort();
    cancelAnimationFrame(this.raf);
    this.uncover?.();
    this.scene.dispose();
  }

  private draw(p: number, rise: number, night: number, time: number) {
    if (!this.canvas.clientWidth || !this.canvas.clientHeight) return;
    if (!this.ready || !zoomed()) {
      const [w, h] = this.sharp.target(this.canvas);
      if (this.canvas.width !== w || this.canvas.height !== h) this.scene.size(w, h);
    }
    this.scene.draw({ time, p, rise, day: 1 - night, lean: this.lean });
    if (!this.ready) {
      this.ready = true;
      this.scene.size(...this.sharp.target(this.canvas));
      this.scene.draw({ time, p, rise, day: 1 - night, lean: this.lean });
      this.o.onReady();
    }
  }

  /** The valley moves only where it can be seen. */
  private hold(covered: boolean) {
    if (covered && !this.uncover) this.uncover = cover();
    else if (!covered && this.uncover) {
      const uncover = this.uncover;
      this.uncover = null;
      uncover();
    }
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (this.frozen || document.hidden) return;
    if (this.ready && (zoomed() || behind("front"))) return;
    const goal = whereNow(this.o.rise);
    const want = this.o.night() ? 1 : 0;
    this.hold(goal.rise < 0.02);
    const above = goal.rise > (this.o.still() ? 0.5 : ABOVE);
    if (above !== this.above) this.o.onAbove((this.above = above));

    if (this.o.still()) {
      const p = Math.round(goal.p * STOPS) / STOPS;
      const rise = goal.rise > 0.5 ? 1 : 0;
      const next = `${p} ${rise} ${want}`;
      this.turn = null;
      if (!this.fading && next !== this.shown) {
        const change = () => {
          this.shown = next;
          /* the still picture stands behind each fade, until the page is out of the scene */
          this.canvas.toggleAttribute("data-under", rise === 0);
          this.draw(p, rise, want, STILL_TIME);
        };
        if (!this.shown) change();
        else {
          this.fading = true;
          this.canvas.setAttribute("data-swap", "");
          setTimeout(() => {
            change();
            this.canvas.removeAttribute("data-swap");
            this.fading = false;
            this.wake();
          }, 240);
        }
      }
      [this.p, this.rise, this.night, this.lean] = [p, rise, want, [0, 0]];
      return;
    }
    this.shown = "";
    this.canvas.removeAttribute("data-under");

    const far = Math.abs(goal.p - this.p) + Math.abs(goal.rise - this.rise);
    /* the water line is gone and nothing is coming back: the valley has the page to itself */
    if (this.ready && goal.rise === 1 && this.rise > 0.999 && this.canvas.dataset.gone === "")
      return;
    delete this.canvas.dataset.gone;
    if (now - this.last >= (far > 0.0005 || this.turn ? MOVING_MS : DRIFT_MS) - 2) {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      const k = 1 - Math.exp(-dt * 9);
      this.p = this.p < 0 ? goal.p : this.p + (goal.p - this.p) * k;
      this.rise += (goal.rise - this.rise) * (this.ready ? k : 1);
      if (Math.abs(goal.rise - this.rise) < 0.0008) this.rise = goal.rise;
      const l = 1 - Math.exp(-dt * 2.2);
      this.lean = [
        this.lean[0] + (this.pointer[0] - this.lean[0]) * l,
        this.lean[1] + (this.pointer[1] - this.lean[1]) * l,
      ];
      if (!this.turn ? want !== Math.round(this.night) : want !== this.turn.to)
        this.turn = { from: this.night, to: want, at: now };
      if (this.turn) {
        const t = Math.min(1, (now - this.turn.at) / TURN_MS);
        this.night = this.turn.from + (this.turn.to - this.turn.from) * ease(t);
        if (t >= 1) this.turn = null;
      }
      this.sharp.draw(
        () => this.draw(this.p, this.rise, this.night, now / 1000),
        () => this.scene.finish()
      );
      if (this.rise === 1) this.canvas.dataset.gone = "";
    }
    this.raf = requestAnimationFrame(this.frame);
  };
}
