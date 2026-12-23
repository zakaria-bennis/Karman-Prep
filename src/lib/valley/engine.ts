/*
 * When the site's valley is drawn, and how sharply. The valley itself is scene.ts (what is there), land.ts
 * (its shape and the way through it) and shader.ts (how it is painted). Founder, 2026-12-23, on a live draft:
 * "Build it into the site"; it replaced the flat drawn valley of 2026-12-11.
 *
 * - On the home page, scrolling flies the camera along the valley. The camera has weight: it leans into a
 *   scroll and settles after it.
 * - Every other page rests at one place (`rest`; founder, 2026-12-16: the whole site is one world) and draws
 *   fewer pictures a second: the mist, the cloud shadows and the snow carry on.
 * - A guided form (the sign-up questions, the reserve welcome) flies the route itself, one answer at a time
 *   (`fly`; founder, 2026-12-19), and rests between answers.
 * - The mode is read from the page: dusk in dark mode, a winter day in light mode. When it changes, the light
 *   turns where the visitor is, over about a second and a half; the page never moves.
 * - It never stops moving slightly (founder, 2026-12-10), at 20 pictures a second after a minute untouched.
 * - Held still (reduced motion, or the footer's button): nothing drifts and the camera does not fly. The
 *   view steps between seven stops down the page and each change is a short fade.
 * - It draws softer by itself on a slow device, stops when the tab is hidden, and holds its last frame
 *   while the page is pinched bigger (lib/flight/hold.ts).
 * - Until it is drawn, and where a device has no graphics card to draw it, the page shows a photograph of it
 *   from the first place (public/valley/still-*, SiteValley.module.css).
 */
import { behind, onLayers, onZoom, show, zoomed } from "@/lib/flight/hold";
import { ValleyScene } from "./scene";

export interface FlightOptions {
  /** True while nothing may move by itself. */
  still: () => boolean;
  /** True in dark mode. */
  night: () => boolean;
  /** The first picture is on the canvas. */
  onReady?: () => void;
  /** A place on the route (0 to 1) to rest at, whatever the scroll: the pages other than home. */
  rest?: number;
}

/** While the camera flies or the light turns: every picture counts. */
const FLY_FRAME_MS = 1000 / 60;
const FRAME_MS = 1000 / 30;
/** Untouched this long, it draws less often, but never stops. */
const IDLE_MS = 60_000;
const IDLE_FRAME_MS = 1000 / 20;
/** A page that rests draws this often: the view does not fly, so fewer pictures look the same. */
const REST_FRAME_MS = 1000 / 20;
/** The camera's spring: how hard the scroll pulls it, and how much it resists. */
const PULL = 30;
const DRAG = 11;
const TURN_MS = 1500;
/** sessionStorage: "1" draws the valley even with no graphics card (scripts/dev, tests). */
const SOFT_KEY = "karman:valley-soft";
const STOPS = 6;
const STILL_TIME = 40;
/* How many pixels to draw: where it starts, how far it may go either way, and how long one picture may
   take (slower than SLOW_MS: draw fewer pixels; quicker than FAST_MS: draw more). A phone's graphics chip
   also has to scroll the page, at up to 120 pictures a second, so a phone starts smaller and the landscape
   may only use a small share of each moment; otherwise scrolling drags. */
interface Pace {
  start: number;
  max: number;
  min: number;
  slowMs: number;
  fastMs: number;
}
const DESK: Pace = { start: 1_300_000, max: 3_000_000, min: 200_000, slowMs: 16, fastMs: 7 };
const PHONE: Pace = { start: 420_000, max: 900_000, min: 130_000, slowMs: 8, fastMs: 3.5 };
const paceFor = (): Pace =>
  matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 700 ? PHONE : DESK;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export class Flight {
  private scene: ValleyScene | null = null;
  private stop = new AbortController();
  private raf = 0;
  private last = 0;
  private touched = 0;
  private ready = false;
  private p = -1;
  private night = 0;
  private turn: { from: number; to: number; at: number } | null = null;
  private rate = DESK;
  private budget = DESK.start;
  /* a timed frame waits for the GPU (gl.finish), a small hitch: every 24 frames while the budget is
     finding its level, every 120 once six timings in a row changed nothing (speed pass, 2026-12-03) */
  private probeEvery = 24;
  private steady = 0;
  private slow = 0;
  private fast = 0;
  private frames = 0;
  /** How fast the camera is going along the valley. */
  private speed = 0;
  private lean: [number, number] = [0, 0];
  private pointer: [number, number] = [0, 0];
  private shown = { p: -1, night: -1 };
  private fading = false;
  private frozen = false;
  /** Where the page itself has flown to (a guided form); null follows the scroll. */
  private flown: number | null = null;
  /** The way to say it is no longer up (hold.ts). */
  private down = () => {};

  constructor(
    private canvas: HTMLCanvasElement,
    private o: FlightOptions
  ) {}

  /** Sets everything up. False when this browser or device cannot draw the landscape. */
  async start(): Promise<boolean> {
    this.rate = paceFor();
    this.budget = this.rate.start;
    let soft = false;
    try {
      // the picture scripts draw it without a graphics card
      soft = sessionStorage.getItem(SOFT_KEY) === "1";
    } catch {
      // storage blocked: an ordinary visit
    }
    if (soft) this.budget = this.rate.min;
    try {
      const scene = await ValleyScene.load(this.canvas, this.rate === PHONE, soft);
      if (this.stop.signal.aborted) {
        scene.dispose();
        return false;
      }
      this.scene = scene;
    } catch {
      return false;
    }
    const { signal } = this.stop;
    const touch = () => this.wake();
    for (const type of ["scroll", "pointermove", "pointerdown", "keydown", "resize"] as const)
      addEventListener(type, touch, { passive: true, signal });
    document.addEventListener("visibilitychange", touch, { signal });
    /* carry on once the page is back at its own size, or the picture over it has gone */
    onZoom(touch, signal);
    signal.addEventListener("abort", onLayers(touch));
    this.canvas.addEventListener("webglcontextrestored", touch, { signal });
    addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "mouse")
          this.pointer = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
      },
      { passive: true, signal }
    );
    this.night = this.o.night() ? 1 : 0;
    this.wake();
    /* for the picture scripts: draw one exact moment and hold it */
    (window as unknown as { __flight?: unknown }).__flight = (
      p: number | null,
      night = 0,
      time = STILL_TIME,
      pixels = this.budget
    ) => {
      this.budget = pixels;
      this.frozen = p !== null;
      if (p !== null) this.draw(p, night, time);
      else this.wake();
    };
    this.down = show(this, "page");
    return true;
  }

  /** A guided form flies the route itself: go to this place (0 to 1) and rest there, whatever the scroll. */
  fly(p: number) {
    this.flown = Math.min(1, Math.max(0, p));
    this.wake();
  }

  /** Something changed (the mode, the still button, the page): look again. */
  wake() {
    this.touched = performance.now();
    if (!this.raf && this.scene) this.raf = requestAnimationFrame(this.frame);
  }

  dispose() {
    this.stop.abort();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.scene?.dispose();
    this.scene = null;
    this.down();
  }

  /** True while something is up in front of it (hold.ts): it then holds its last frame (unless its
   *  canvas changed size, which clears it). */
  private resting(): boolean {
    if (!this.ready || !behind("page")) return false;
    const [cw, ch] = this.target();
    return this.canvas.width === cw && this.canvas.height === ch;
  }

  /** The canvas's size in pixels for its size on the page and the pixel budget. */
  private target(): [number, number] {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return [this.canvas.width, this.canvas.height];
    const scale = Math.min(Math.sqrt(this.budget / (w * h)), Math.min(devicePixelRatio || 1, 2));
    return [Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale))];
  }

  private size() {
    if (!this.scene || !this.canvas.clientWidth || !this.canvas.clientHeight) return;
    /* pinched bigger: no new pixel budget while Safari is painting the page bigger (hold.ts) */
    if (this.ready && zoomed()) return;
    const [cw, ch] = this.target();
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.scene.size(cw, ch);
    }
  }

  private draw(p: number, night: number, time: number) {
    if (!this.scene) return;
    this.size();
    this.scene.draw({ time, p, day: 1 - night, lean: this.lean });
    this.shown = { p, night };
    if (!this.ready) {
      this.ready = true;
      this.o.onReady?.();
    }
  }

  /** Every so often, time one picture and draw softer or sharper to suit the device. */
  private pace(p: number, night: number, time: number) {
    if (!this.scene) return;
    const t0 = performance.now();
    this.draw(p, night, time);
    this.scene.finish();
    const ms = performance.now() - t0;
    const { min, max, slowMs, fastMs } = this.rate;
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
    this.probeEvery = this.steady >= 6 ? 120 : 24;
  }

  /** Moves the camera toward `goal` as a weight on a damped spring, and leans it with the pointer. */
  private glide(goal: number, dt: number) {
    for (let n = 0; n < 4; n++) {
      this.speed += ((goal - this.p) * PULL - this.speed * DRAG) * (dt / 4);
      this.p += this.speed * (dt / 4);
    }
    if (Math.abs(goal - this.p) < 0.0002 && Math.abs(this.speed) < 0.001) {
      this.p = goal;
      this.speed = 0;
    }
    this.p = Math.min(1, Math.max(0, this.p));
    const k = 1 - Math.exp(-dt * 2.2);
    this.lean = [
      this.lean[0] + (this.pointer[0] - this.lean[0]) * k,
      this.lean[1] + (this.pointer[1] - this.lean[1]) * k,
    ];
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (!this.scene || this.frozen || document.hidden) return;
    /* woken again when the picture in front goes, or the page is back at its own size */
    if (this.resting() || (this.ready && zoomed())) return;
    const still = this.o.still();
    const max = document.documentElement.scrollHeight - innerHeight;
    /* a place the page chose (a resting page, or a guided form's step) wins over the scroll */
    const rest = this.o.rest ?? this.flown ?? undefined;
    const goal = rest !== undefined ? rest : max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    const want = this.o.night() ? 1 : 0;

    if (still) {
      /* no flying and no drifting: step between the stops, each change a short fade */
      const stop = rest !== undefined ? rest : Math.round(goal * STOPS) / STOPS;
      this.turn = null;
      if (!this.fading && (stop !== this.shown.p || want !== this.shown.night)) {
        if (this.shown.p < 0) {
          this.draw(stop, want, STILL_TIME);
        } else {
          this.fading = true;
          this.canvas.setAttribute("data-swap", "");
          setTimeout(() => {
            this.draw(stop, want, STILL_TIME);
            this.canvas.removeAttribute("data-swap");
            this.fading = false;
            this.wake();
          }, 240);
        }
      }
      this.p = stop;
      this.speed = 0;
      this.lean = [0, 0];
      this.night = want;
      return;
    }

    const idle = now - this.touched >= IDLE_MS;
    /* resting (not on the way to a form's next step): fewer pictures look the same */
    const arrived = rest !== undefined && (this.p < 0 || this.p === rest);
    const flying = this.turn || Math.abs(this.speed) > 0.002 || (this.p >= 0 && this.p !== goal);
    const every = flying ? FLY_FRAME_MS : arrived ? REST_FRAME_MS : idle ? IDLE_FRAME_MS : FRAME_MS;
    if (now - this.last >= every - 2) {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (this.p < 0) this.p = goal;
      this.glide(goal, dt);
      /* the mode: the sun sets or rises from wherever it is now */
      if (!this.turn ? want !== Math.round(this.night) : want !== this.turn.to)
        this.turn = { from: this.night, to: want, at: now };
      if (this.turn) {
        const t = Math.min(1, (now - this.turn.at) / TURN_MS);
        this.night = this.turn.from + (this.turn.to - this.turn.from) * ease(t);
        if (t >= 1) this.turn = null;
      }
      this.frames++;
      const time = now / 1000;
      if (this.frames % this.probeEvery === 8) this.pace(this.p, this.night, time);
      else this.draw(this.p, this.night, time);
    }
    this.raf = requestAnimationFrame(this.frame);
  };
}
