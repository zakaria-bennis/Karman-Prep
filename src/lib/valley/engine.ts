/*
 * The site's live landscape: the drawn valley the home page flew before the filmed descent (this file at
 * commit 378042d3^1; founder, 2026-12-11: "the version prior to changing to the space one"), cut down to
 * one route: the portals' endless world, its photographs and its carry between pages are left out.
 *
 * - On the home page, scrolling flies the camera: how far down the page is how far along the route, from
 *   above the clouds, down through them, past the snow peaks and along the valley to the sea.
 * - Every other page rests at one place high on the route (`rest`, founder, 2026-12-16: the whole site is one
 *   world, no space) and draws fewer pictures a second: only the water, the clouds and the mist move.
 * - A guided form (the sign-up questions, the reserve welcome) flies the same route itself, one answer at a
 *   time (`fly`, founder, 2026-12-19: the forms keep the home page's valley), and rests between answers.
 * - The mode is read from the page (light or dark). When it changes, the sun sets or rises where the
 *   visitor is, over about a second and a half; the page never moves.
 * - A little cleaner than before (shader.ts, the K_ numbers), and it never stops moving slightly (founder,
 *   2026-12-10: "keep that full video look where it's like constantly moving slightly"): the clouds, the
 *   water, the mist and the camera's slow breath carry on, at 20 pictures a second after a minute untouched.
 * - Held still (reduced motion, or the footer's button): nothing drifts and the camera does not fly. The
 *   view steps between seven stops down the page and each change is a short fade.
 * - It draws softer by itself on a slow device, stops when the tab is hidden, and holds its last frame
 *   while the page is pinched bigger (lib/flight/hold.ts).
 */
import { behind, onLayers, onZoom, show, zoomed } from "@/lib/flight/hold";
import { FRAG, VERT } from "./shader";
import { makeProgram, type Made } from "@/lib/flight/gl";

export type FlightLight = "dawn" | "day" | "sunset" | "night";

export interface FlightOptions {
  /** True while nothing may move by itself. */
  still: () => boolean;
  /** True in dark mode. */
  night: () => boolean;
  /** The first picture is on the canvas. */
  onReady?: () => void;
  /** The light now on screen, for the page's own colours. */
  onLight?: (light: FlightLight) => void;
  /** A place on the route (0 to 1) to rest at, whatever the scroll: the pages other than home. */
  rest?: number;
}

const FRAME_MS = 1000 / 30;
/** Untouched this long, it draws less often, but never stops. */
const IDLE_MS = 60_000;
const IDLE_FRAME_MS = 1000 / 20;
/** A page that rests draws this often: the view does not fly, so fewer pictures look the same. */
const REST_FRAME_MS = 1000 / 15;
const TURN_MS = 1500;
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
const DESK: Pace = { start: 620_000, max: 1_500_000, min: 130_000, slowMs: 16, fastMs: 7 };
const PHONE: Pace = { start: 300_000, max: 620_000, min: 110_000, slowMs: 8, fastMs: 3.5 };
const paceFor = (): Pace =>
  matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 700 ? PHONE : DESK;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export class Flight {
  private gl: WebGLRenderingContext | null = null;
  /** What build() made on the graphics card, so dispose() can give it back at once. */
  private made: Made | null = null;
  private uniforms: Record<
    "uRes" | "uTime" | "uP" | "uNight" | "uIntro" | "uWx",
    WebGLUniformLocation | null
  > = { uRes: null, uTime: null, uP: null, uNight: null, uIntro: null, uWx: null };
  /** The opening now playing: when it began and how long it runs. */
  private opening: { at: number; ms: number } | null = null;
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
  private light: FlightLight | null = null;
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

  /** Sets everything up. False when this browser cannot draw the landscape. */
  start(): boolean {
    const gl = this.canvas.getContext("webgl", {
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
    if (!gl) return false;
    this.gl = gl;
    this.rate = paceFor();
    this.budget = this.rate.start;
    if (!this.build()) return false;
    const { signal } = this.stop;
    const touch = () => this.wake();
    for (const type of ["scroll", "pointermove", "pointerdown", "keydown", "resize"] as const)
      addEventListener(type, touch, { passive: true, signal });
    document.addEventListener("visibilitychange", touch, { signal });
    /* carry on once the page is back at its own size, or the picture over it has gone */
    onZoom(touch, signal);
    signal.addEventListener("abort", onLayers(touch));
    this.canvas.addEventListener("webglcontextlost", (e) => e.preventDefault(), { signal });
    this.canvas.addEventListener(
      "webglcontextrestored",
      () => {
        if (this.build()) this.wake();
      },
      { signal }
    );
    this.night = this.o.night() ? 1 : 0;
    this.wake();
    /* for the picture scripts: draw one exact moment and hold it */
    (window as unknown as { __flight?: unknown }).__flight = (
      p: number | null,
      night = 0,
      time = STILL_TIME
    ) => {
      this.frozen = p !== null;
      if (p !== null) this.draw(p, night, time);
      else this.wake();
    };
    this.down = show(this, "page");
    return true;
  }

  /** Plays the opening (shader.ts: the sun climbs over the ridge as the mist drains). False when held still. */
  open(ms = 4200): boolean {
    if (!this.gl || this.o.still()) return false;
    this.opening = { at: performance.now(), ms };
    this.wake();
    return true;
  }

  /** How far through the opening it is at `now` (1 when none is playing). */
  private stage(now: number): number {
    const o = this.opening;
    if (!o) return 1;
    const t = Math.min(1, Math.max(0, (now - o.at) / o.ms));
    if (t >= 1) this.opening = null;
    return t;
  }

  /** A guided form flies the route itself: go to this place (0 to 1) and rest there, whatever the scroll. */
  fly(p: number) {
    this.flown = Math.min(1, Math.max(0, p));
    this.wake();
  }

  /** Something changed (the mode, the still button, the page): look again. */
  wake() {
    this.touched = performance.now();
    if (!this.raf && this.gl) this.raf = requestAnimationFrame(this.frame);
  }

  dispose() {
    this.stop.abort();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    const gl = this.gl;
    if (gl && !gl.isContextLost()) {
      if (this.made?.noise) gl.deleteTexture(this.made.noise);
      if (this.made?.buf) gl.deleteBuffer(this.made.buf);
      if (this.made) gl.deleteProgram(this.made.prog);
    }
    this.made = null;
    this.gl = null;
    this.down();
  }

  /** True while something is up in front of it (hold.ts): it then holds its last frame (unless its
   *  canvas changed size, which clears it). */
  private resting(): boolean {
    if (!this.ready || !behind("page")) return false;
    const [cw, ch] = this.target();
    return this.canvas.width === cw && this.canvas.height === ch;
  }

  private build(): boolean {
    const gl = this.gl;
    if (!gl) return false;
    const made = makeProgram(gl, VERT, FRAG);
    if (!made) return false;
    this.made = made;
    for (const name of Object.keys(this.uniforms) as (keyof Flight["uniforms"])[])
      this.uniforms[name] = gl.getUniformLocation(made.prog, name);
    this.shown = { p: -1, night: -1 };
    return true;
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
    const gl = this.gl;
    if (!gl || !this.canvas.clientWidth || !this.canvas.clientHeight) return;
    /* pinched bigger: no new pixel budget while Safari is painting the page bigger (hold.ts) */
    if (this.ready && zoomed()) return;
    const [cw, ch] = this.target();
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
      gl.viewport(0, 0, cw, ch);
    }
  }

  private draw(p: number, night: number, time: number, intro = 1) {
    const gl = this.gl;
    if (!gl || gl.isContextLost()) return;
    this.size();
    gl.uniform2f(this.uniforms.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.uniforms.uTime, time);
    gl.uniform1f(this.uniforms.uP, p);
    gl.uniform1f(this.uniforms.uNight, night);
    gl.uniform1f(this.uniforms.uIntro, intro);
    gl.uniform4f(this.uniforms.uWx, 0, 0, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.shown = { p, night };
    if (!this.ready) {
      this.ready = true;
      this.o.onReady?.();
    }
  }

  /** Every so often, time one picture and draw softer or sharper to suit the device. */
  private pace(p: number, night: number, time: number) {
    const gl = this.gl;
    if (!gl) return;
    const t0 = performance.now();
    this.draw(p, night, time);
    gl.finish();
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

  private frame = (now: number) => {
    this.raf = 0;
    if (!this.gl || this.frozen || document.hidden) return;
    /* woken again when the picture in front goes, or the page is back at its own size */
    if (this.resting() || (this.ready && zoomed())) return;
    const still = this.o.still();
    const max = document.documentElement.scrollHeight - innerHeight;
    /* a place the page chose (a resting page, or a guided form's step) wins over the scroll */
    const rest = this.o.rest ?? this.flown ?? undefined;
    const goal = rest !== undefined ? rest : max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    const want = this.o.night() ? 1 : 0;
    const light: FlightLight = want
      ? goal > 0.86
        ? "dawn"
        : "night"
      : goal < 0.13
        ? "dawn"
        : goal < 0.62
          ? "day"
          : "sunset";
    if (light !== this.light) {
      this.light = light;
      this.o.onLight?.(light);
    }

    if (still) {
      /* no flying and no drifting: step between the stops, each change a short fade */
      const stop = rest !== undefined ? rest : Math.round(goal * STOPS) / STOPS;
      this.turn = null;
      this.opening = null;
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
      this.night = want;
      return;
    }

    const idle = now - this.touched >= IDLE_MS;
    /* resting (not on the way to a form's next step): fewer pictures look the same */
    const arrived = rest !== undefined && (this.p < 0 || this.p === rest);
    const every = arrived ? REST_FRAME_MS : idle ? IDLE_FRAME_MS : FRAME_MS;
    if (now - this.last >= every - 2) {
      this.last = now;
      if (this.p < 0) this.p = goal;
      this.p += (goal - this.p) * 0.14;
      if (Math.abs(goal - this.p) < 0.0004) this.p = goal;
      /* the mode: the sun sets or rises from wherever it is now */
      if (!this.turn ? want !== Math.round(this.night) : want !== this.turn.to)
        this.turn = { from: this.night, to: want, at: now };
      if (this.turn) {
        const t = Math.min(1, (now - this.turn.at) / TURN_MS);
        this.night = this.turn.from + (this.turn.to - this.turn.from) * ease(t);
        if (t >= 1) this.turn = null;
      }
      this.frames++;
      const intro = this.stage(now);
      const time = now / 1000;
      /* the opening is not timed for pace: its mist is heavier to draw than the resting view */
      if (this.frames % this.probeEvery === 8 && intro >= 1) this.pace(this.p, this.night, time);
      else this.draw(this.p, this.night, time, intro);
    }
    this.raf = requestAnimationFrame(this.frame);
  };
}
