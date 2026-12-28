/*
 * When the site's valley is drawn, and how sharply. The valley itself is scene.ts (what is there), land.ts
 * (its shape and the way through it) and shader.ts (how it is painted). Founder, 2026-12-23, on a live draft:
 * "Build it into the site"; it replaced the flat drawn valley of 2026-12-11.
 *
 * - On the home page, scrolling flies the camera along the valley. The camera has weight: it leans into a
 *   scroll and settles after it.
 * - Every other page rests at one place (`rest`; founder, 2026-12-16: the whole site is one world) and draws
 *   fewer pictures a second: the mist, the cloud shadows and the snow carry on.
 * - At the foot of a page the camera comes down to a half-frozen lake where Karman's name stands (lake/;
 *   founder, 2026-12-24). The page keeps an empty place for it (`room`), and the last screen of scrolling is the
 *   way down. The lake is made ready only when the visitor nears it.
 * - A guided form (the sign-up questions, the reserve welcome) flies the route itself, one answer at a time
 *   (`fly`; founder, 2026-12-19), and rests between answers.
 * - The mode is read from the page: dusk in dark mode, a winter day in light mode. When it changes, the light
 *   turns where the visitor is, in well under a second, as the page's own colours do; the page never moves.
 * - It never stops moving slightly (founder, 2026-12-10), at 20 pictures a second after a minute untouched.
 * - Held still (reduced motion, or the footer's button): nothing drifts and the camera does not fly. The
 *   view steps between seven stops down the page and each change is a short fade.
 * - It draws softer by itself on a slow device, stops when the tab is hidden, and holds its last frame
 *   while the page is pinched bigger (lib/flight/hold.ts).
 * - Until it is drawn, and where a device has no graphics card to draw it, the page shows a photograph of it
 *   from the first place (public/valley/still-*, SiteValley.module.css). If the graphics card takes the canvas
 *   back while the page is open (a lost context), or will not take a shader, the photograph shows until the
 *   valley can be drawn.
 */
import { behind, onLayers, onZoom, show, zoomed } from "@/lib/flight/hold";
import { Sharpness } from "@/lib/flight/sharpness";
import { ValleyScene, type Foot } from "./scene";

export interface FlightOptions {
  /** True while nothing may move by itself. */
  still: () => boolean;
  /** True in dark mode. */
  night: () => boolean;
  /** A picture is on the canvas: the first, and the first again after the graphics card gave it back. */
  onReady?: () => void;
  /** The graphics card took the canvas away: nothing is on it until onReady says so again. */
  onLost?: () => void;
  /** A place on the route (0 to 1) to rest at, whatever the scroll: the pages other than home. */
  rest?: number;
  /** The empty place the footer keeps for the word on the lake; its bottom edge is the water. Left out, the page
   *  has no lake. */
  room?: HTMLElement | null;
  /** The lake is ready to draw (true), or this device cannot draw it (false). */
  onLake?: (drawn: boolean) => void;
  /** How far down to the lake the camera is, 0 to 1, whenever it changes. */
  onDown?: (down: number) => void;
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
/** The light turns in the time the page's colours fade (components/shared/skyTime.ts, SKY_FADE). */
const TURN_MS = 650;
const STOPS = 6;
const STILL_TIME = 40;
/** Where on the route the home page's lake lies: the scroll flies this far, and the footer is the way down. */
const LAKE_AT = 0.9;
/** The way down takes this much of a screen of scrolling. */
const WAY_DOWN = 0.95;
/** The word is up while less than this much of a screen is left. */
const WORD_UP = 0.38;
/** The lake is made ready when the visitor is this many screens from the end. */
const LAKE_AHEAD = 2.5;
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
  private sharp = new Sharpness();
  /** How fast the camera is going along the valley. */
  private speed = 0;
  private lean: [number, number] = [0, 0];
  private pointer: [number, number] = [0, 0];
  /** Where the page is being pointed at, in its own pixels. */
  private point: [number, number] | null = null;
  /** How far the camera has come down to the lake, and how fast. */
  private down = 0;
  private sinking = 0;
  private asked = false;
  private shown = { p: -1, night: -1, down: 0, left: 0 };
  private fading = false;
  private frozen = false;
  /** The graphics card has taken the canvas away; nothing can be drawn until it gives it back. */
  private lost = false;
  /** Where the page itself has flown to (a guided form); null follows the scroll. */
  private flown: number | null = null;
  /** The way to say it is no longer up (hold.ts). */
  private leave = () => {};

  constructor(
    private canvas: HTMLCanvasElement,
    private o: FlightOptions
  ) {}

  /** Sets everything up. False when this browser or device cannot draw the landscape. */
  async start(): Promise<boolean> {
    const { small, soft } = this.sharp;
    try {
      const scene = await ValleyScene.load(this.canvas, small, soft);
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
    /* a lost canvas is empty (some browsers paint it black): say so, so the photograph shows, and draw
       from nothing once it is given back */
    this.canvas.addEventListener("webglcontextlost", this.empty, { signal });
    this.canvas.addEventListener(
      "webglcontextrestored",
      () => {
        this.lost = false;
        this.shown = { p: -1, night: -1, down: 0, left: 0 };
        touch();
      },
      { signal }
    );
    addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "mouse")
          this.pointer = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
      },
      { passive: true, signal }
    );
    /* the water answers a mouse wherever it goes, and a finger while it is down */
    for (const type of ["pointermove", "pointerdown"] as const)
      addEventListener(type, (e) => (this.point = [e.clientX, e.clientY]), {
        passive: true,
        signal,
      });
    for (const type of ["pointerup", "pointercancel"] as const)
      addEventListener(type, (e) => e.pointerType !== "mouse" && (this.point = null), {
        passive: true,
        signal,
      });
    document.documentElement.addEventListener("pointerleave", () => (this.point = null), {
      passive: true,
      signal,
    });
    this.night = this.o.night() ? 1 : 0;
    this.wake();
    /* for the picture scripts: draw one exact moment and hold it */
    (window as unknown as { __flight?: unknown }).__flight = (
      p: number | null,
      night = 0,
      time = STILL_TIME,
      pixels = this.sharp.budget,
      down = 0
    ) => {
      this.sharp.budget = pixels;
      this.frozen = p !== null;
      if (p !== null) this.draw(p, night, time, 0, down);
      else this.wake();
    };
    this.leave = show(this, "page");
    return true;
  }

  /** A guided form flies the route itself: go to this place (0 to 1) and rest there, whatever the scroll. */
  fly(p: number) {
    this.flown = Math.min(1, Math.max(0, p));
    this.wake();
  }

  /** The canvas has no picture to show: the photograph stands in for it, until the canvas is given back. */
  private empty = () => {
    this.lost = true;
    this.ready = false;
    this.fading = false;
    this.canvas.removeAttribute("data-swap");
    this.o.onLost?.();
  };

  /** Something changed (the mode, the still button, the page): look again. */
  wake() {
    this.touched = performance.now();
    if (!this.raf && this.scene) this.raf = requestAnimationFrame(this.frame);
  }

  /** What is on the screen now, or null before the first picture (lib/gallery/way.ts keeps it for the way back). */
  picture(): string | null {
    if (!this.scene || !this.ready) return null;
    const { p, night, down } = this.shown;
    this.draw(p, night, performance.now() / 1000, 0, down);
    return this.canvas.toDataURL("image/jpeg", 0.86);
  }

  dispose() {
    this.stop.abort();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.scene?.dispose();
    this.scene = null;
    this.leave();
  }

  /** True while something is up in front of it (hold.ts): it then holds its last frame (unless its
   *  canvas changed size, which clears it). */
  private resting(): boolean {
    if (!this.ready || !behind("page")) return false;
    const [cw, ch] = this.sharp.target(this.canvas);
    return this.canvas.width === cw && this.canvas.height === ch;
  }

  private size() {
    if (!this.scene || !this.canvas.clientWidth || !this.canvas.clientHeight) return;
    /* pinched bigger: no new pixel budget while Safari is painting the page bigger (hold.ts) */
    if (this.ready && zoomed()) return;
    const [cw, ch] = this.sharp.target(this.canvas);
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.scene.size(cw, ch);
    }
  }

  /** What is left of the page below, in screens, and how far down to the lake that is. */
  private end(): { left: number; goal: number } {
    const h = innerHeight;
    const max = document.documentElement.scrollHeight - h;
    if (!this.o.room || max <= 0) return { left: 0, goal: 0 };
    const left = Math.max(0, max - scrollY);
    /* a page that hardly scrolls still begins at the top of the way down */
    return { left: left / h, goal: Math.max(0, 1 - left / Math.min(WAY_DOWN * h, max)) };
  }

  /** The lake's moment, when the camera is on its way down to it. */
  private foot(down: number, time: number, dt: number): Foot | undefined {
    const { room } = this.o;
    if (!room || down <= 0) return undefined;
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const { left } = this.end();
    const bottom = room.getBoundingClientRect().bottom;
    return {
      down,
      left: (left * innerHeight) / h,
      word: (bottom - left * innerHeight) / h,
      time,
      dt,
      up: !dt || left < WORD_UP,
      pointer: this.point && {
        x: (this.point[0] / w) * 2 - 1,
        y: 1 - (this.point[1] / h) * 2,
      },
      view: { w, h },
    };
  }

  /** Makes the lake ready once the visitor is near it. */
  private ask(left: number) {
    const { scene } = this;
    if (this.asked || !scene || !this.ready || !this.o.room || left > LAKE_AHEAD) return;
    this.asked = true;
    const { signal } = this.stop;
    const at = this.o.rest ?? LAKE_AT;
    scene
      .addLake(at, () => signal.aborted)
      .catch(() => false)
      .then((drawn) => {
        if (signal.aborted) return;
        this.o.onLake?.(drawn);
        this.shown.left = -1;
        this.wake();
      });
  }

  private draw(p: number, night: number, time: number, dt = 0, down = this.down) {
    if (!this.scene || this.lost) return;
    this.size();
    const foot = this.foot(down, time, dt);
    this.scene.draw({ time, p, day: 1 - night, lean: this.lean, foot });
    /* lost while it was still loading, or a shader refused: an unpainted canvas is black, never shown */
    if (this.scene.blank()) return this.empty();
    if (this.shown.down !== down) this.o.onDown?.(down);
    this.shown = { p, night, down, left: this.end().left };
    if (!this.ready) {
      this.ready = true;
      this.o.onReady?.();
    }
  }

  /** Moves the camera toward `goal` along the valley and `down` to the lake, as a weight on a damped spring, and
   *  leans it with the pointer. */
  private glide(goal: number, down: number, dt: number) {
    for (let n = 0; n < 4; n++) {
      this.speed += ((goal - this.p) * PULL - this.speed * DRAG) * (dt / 4);
      this.p += this.speed * (dt / 4);
    }
    if (Math.abs(goal - this.p) < 0.0002 && Math.abs(this.speed) < 0.001) {
      this.p = goal;
      this.speed = 0;
    }
    this.p = Math.min(1, Math.max(0, this.p));
    for (let n = 0; n < 4; n++) {
      this.sinking += ((down - this.down) * PULL - this.sinking * DRAG) * (dt / 4);
      this.down += this.sinking * (dt / 4);
    }
    if (Math.abs(down - this.down) < 0.0005 && Math.abs(this.sinking) < 0.002) {
      this.down = down;
      this.sinking = 0;
    }
    this.down = Math.min(1, Math.max(0, this.down));
    const k = 1 - Math.exp(-dt * 2.2);
    this.lean = [
      this.lean[0] + (this.pointer[0] - this.lean[0]) * k,
      this.lean[1] + (this.pointer[1] - this.lean[1]) * k,
    ];
  }

  /** How far along the route the scroll has flown: to the lake by the time the footer begins. */
  private along(max: number): number {
    if (max <= 0) return 0;
    const share = (to: number) => Math.min(1, Math.max(0, scrollY / to));
    if (!this.o.room) return share(max);
    return LAKE_AT * share(Math.max(1, max - WAY_DOWN * innerHeight));
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (!this.scene || this.lost || this.frozen || document.hidden) return;
    /* woken again when the picture in front goes, or the page is back at its own size */
    if (this.resting() || (this.ready && zoomed())) return;
    const still = this.o.still();
    const { left, goal: down } = this.end();
    this.ask(left);
    const max = document.documentElement.scrollHeight - innerHeight;
    /* a place the page chose (a resting page, or a guided form's step) wins over the scroll */
    const rest = this.o.rest ?? this.flown ?? undefined;
    const goal = rest ?? this.along(max);
    const want = this.o.night() ? 1 : 0;
    const top = this.o.room ? LAKE_AT : 1;

    if (still) {
      /* no flying and no drifting: step between the stops, each change a short fade */
      const stop = rest !== undefined ? rest : (Math.round((goal / top) * STOPS) / STOPS) * top;
      const foot = down > 0.5 ? 1 : 0;
      this.turn = null;
      if (
        !this.fading &&
        (stop !== this.shown.p || want !== this.shown.night || foot !== this.shown.down)
      ) {
        this.down = foot;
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
      } else if (!this.fading && foot && left !== this.shown.left) {
        /* the word goes with the page, as the links do */
        this.draw(stop, want, STILL_TIME);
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
    const flying =
      this.turn ||
      Math.abs(this.speed) > 0.002 ||
      (this.p >= 0 && this.p !== goal) ||
      (down > 0 && !idle) ||
      this.down !== down;
    const every = flying ? FLY_FRAME_MS : arrived ? REST_FRAME_MS : idle ? IDLE_FRAME_MS : FRAME_MS;
    if (now - this.last >= every - 2) {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (this.p < 0) {
        this.p = goal;
        this.down = down;
      }
      this.glide(goal, down, dt);
      /* the mode: the sun sets or rises from wherever it is now */
      if (!this.turn ? want !== Math.round(this.night) : want !== this.turn.to)
        this.turn = { from: this.night, to: want, at: now };
      if (this.turn) {
        const t = Math.min(1, (now - this.turn.at) / TURN_MS);
        this.night = this.turn.from + (this.turn.to - this.turn.from) * ease(t);
        if (t >= 1) this.turn = null;
      }
      this.sharp.draw(
        () => this.draw(this.p, this.night, now / 1000, dt),
        () => this.scene?.finish()
      );
    }
    this.raf = requestAnimationFrame(this.frame);
  };
}
