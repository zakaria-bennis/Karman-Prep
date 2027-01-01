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
 *   way down. The lake is made ready while the visitor reads, or as soon as they near it: the graphics card meets it a
 *   small piece at a time, out of sight, and it finds how sharp it may be. From then on the canvas keeps its size, so
 *   nothing is left to do when the word comes up, however quickly the visitor gets there (2026-12-31).
 * - A guided form (the sign-up questions, the reserve welcome) flies the route itself, one answer at a time
 *   (`fly`; founder, 2026-12-19), and rests between answers.
 * - The sign-in and sign-up pages come down to our cabin (`visit`, village/; founder, 2026-12-28): from the home
 *   page's own view, in one move, as soon as the cabin has loaded. Someone who has just seen it starts there.
 * - The mode is read from the page: dusk in dark mode, a winter day in light mode. When it changes, the light
 *   turns where the visitor is, as quickly as the knob crosses (lib/themes/sky-turn.ts); the page never moves.
 * - It never stops moving slightly (founder, 2026-12-10), at 20 pictures a second after a minute untouched.
 * - Held still (reduced motion, or the footer's button): nothing drifts and the camera does not fly. The
 *   view steps between seven stops down the page and each change is a short fade.
 * - On a phone the page's own scrolling comes first (2026-12-29, "really stuttery"): the graphics chip that draws the
 *   valley also has to slide the page, up to 120 times a second. A page that rests holds its picture while it is
 *   scrolled, and the snow goes on from there; where the camera flies, it draws fewer pixels until it settles.
 * - It draws softer by itself on a slow device, stops when the tab is hidden, and holds its last frame
 *   while the page is pinched bigger (lib/flight/hold.ts).
 * - Until it is drawn, and where a device has no graphics card to draw it, the page shows a photograph of it
 *   from the first place (public/valley/still-*, SiteValley.module.css). If the graphics card takes the canvas
 *   back while the page is open (a lost context), or will not take a shader, the photograph shows until the
 *   valley can be drawn.
 */
import { behind, onLayers, onZoom, show, zoomed } from "@/lib/flight/hold";
import { Sharpness, type Pace } from "@/lib/flight/sharpness";
import { skyTurn } from "@/lib/themes/sky-turn";
import { ValleyScene, type Foot } from "./scene";
import { Trip } from "./village/trip";
import type { Page } from "./village/way";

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
  /** The page is at our cabin: which one, and whether the camera flies there or is there from the start. */
  visit?: { page: Page; fly: boolean };
  /** The camera is coming in through the window: the words now lie on the room. */
  onInside?: () => void;
  /** The cabin is up (true), or it cannot be shown (false). */
  onCabin?: (drawn: boolean) => void;
  /** The lake is ready to draw (true), or this device cannot draw it (false). */
  onLake?: (drawn: boolean) => void;
  /** The word stands (true), or is no longer up (false). */
  onWord?: (stands: boolean) => void;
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
/** The page has stopped scrolling when it has not moved for this long. */
const SCROLL_MS = 160;
/** How sharp it is, and how long one picture may take (flight/sharpness.ts). A resting phone draws 20 pictures a second,
 *  so each has time for the full 900,000 pixels every phone reached before; one that is scrolling gets the third. */
const PHONE: Pace = { start: 900_000, max: 900_000, min: 420_000, slowMs: 28, fastMs: 16 };
const DESK: Pace = { start: 1_300_000, max: 3_000_000, min: 200_000, slowMs: 18, fastMs: 13 };
const PHONE_MOVING: Pace = {
  start: 300_000,
  max: 420_000,
  /* below this a picture is softer and hardly quicker: its shapes cost the rest (2.4 ms here, 2.1 at 130,000) */
  min: 260_000,
  slowMs: 4.5,
  fastMs: 2.5,
};
/** Over the lake every picture counts, and each has the lake, its reflection and the letters in it: it must be drawn within
 *  one picture of the screen, or the word comes up in steps. */
const LAKE = {
  phone: { start: 600_000, max: 900_000, min: 260_000, slowMs: 11, fastMs: 5 },
  desk: { start: 1_300_000, max: 3_000_000, min: 200_000, slowMs: 13, fastMs: 7 },
};
/** The canvas over the footer's lake takes every dot of the screen, up to this many, so the letters are crisp there; the
 *  valley behind them keeps its own pixels (scene.ts, size). */
const PHONE_FULL = 2_200_000;
const DESK_FULL = 9_000_000;
/** A new size holds the page up, so it does from when the lake is ready. A phone, which has to slide the page too, does
 *  when the visitor stands this many screens from the end, or passes the last few. */
const FULL_NEAR = 7;
const FULL_FROM = 1.5;
/** The camera's spring: how hard the scroll pulls it, and how much it resists. */
const PULL = 30;
const DRAG = 11;
const STOPS = 6;
const STILL_TIME = 40;
/** Where on the route the home page's lake lies: the scroll flies this far, and the footer is the way down. */
const LAKE_AT = 0.9;
/** The way down takes this much of a screen of scrolling. */
const WAY_DOWN = 0.95;
/** The lake is made ready when the visitor is this many screens from the end, or has not scrolled for this long. */
const LAKE_AHEAD = 2.5;
const LAKE_QUIET_MS = 1500;
/** The most steps to find how sharp the lake may be: its size, the first whole picture, then the tries. */
const TRIES = 11;
/** Between two pieces of making it ready, and between two tries: the page has the card to itself meanwhile. */
const PIECE_MS = 16;
const SLOW_MS = 250;
const TRY_MS = 60;

export class Flight {
  private scene: ValleyScene | null = null;
  private stop = new AbortController();
  private raf = 0;
  private last = 0;
  private touched = 0;
  /** When the page last scrolled. (It has just opened: as good as a scroll.) */
  private scrolled = performance.now();
  /** Seconds, for everything that drifts. It stands still while the picture is held, so nothing leaps after. */
  private time = performance.now() / 1000;
  private ready = false;
  /** The canvas's size on the page when it was last drawn. */
  private drawnFor: [number, number] = [0, 0];
  private p = -1;
  private night = 0;
  private turn: { from: number; to: number; at: number } | null = null;
  private sharp = new Sharpness(PHONE, DESK, PHONE_MOVING, LAKE);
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
  /** The lake is there to be drawn. */
  private lake = false;
  /** The word stands. */
  private stands = false;
  /** It is being made ready. */
  private making = false;
  /** The canvas has the screen's own dots. */
  private full = false;
  /** How many pixels the valley was last drawn with. */
  private picked = "";
  private shown = { p: -1, night: -1, down: 0, left: 0 };
  private fading = false;
  private frozen = false;
  /** The graphics card has taken the canvas away; nothing can be drawn until it gives it back. */
  private lost = false;
  /** Where the page itself has flown to (a guided form); null follows the scroll. */
  private flown: number | null = null;
  /** The way down to our cabin, once it has loaded. */
  private trip: Trip | null = null;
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
    addEventListener("scroll", () => (this.scrolled = performance.now()), {
      passive: true,
      signal,
    });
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
    if (this.o.visit) this.toCabin(this.o.visit);
    this.wake();
    /* for the picture scripts: draw one exact moment and hold it */
    (window as unknown as { __flight?: unknown }).__flight = (
      p: number | null,
      night = 0,
      time = STILL_TIME,
      pixels = this.sharp.budget,
      down = 0
    ) => {
      this.frozen = p !== null;
      this.sharp.over = this.full = p !== null && this.lake && down > 0;
      this.sharp.budget = pixels;
      if (p !== null) this.draw(p, night, time, 0, down, true);
      else this.wake();
    };
    /* the same, on the way to our cabin: `t` seconds after setting out */
    (window as unknown as { __visit?: unknown }).__visit = (
      t: number,
      night = 0,
      pixels = this.sharp.budget
    ) => {
      if (!this.trip) return false;
      this.sharp.budget = pixels;
      this.frozen = true;
      this.trip.at(t);
      this.draw(0, night, STILL_TIME + t, 1e-6);
      return true;
    };
    this.leave = show(this, "page");
    return true;
  }

  /** Loads our cabin, then sets out for it. */
  private toCabin({ page, fly }: NonNullable<FlightOptions["visit"]>) {
    const { scene } = this;
    const { signal } = this.stop;
    scene
      ?.addCabin(page, () => signal.aborted)
      .catch(() => false)
      .then((drawn) => {
        if (signal.aborted) return;
        if (drawn) {
          this.trip = new Trip(page, () => scene.first(STILL_TIME), fly);
          this.shown.night = -1;
        }
        this.o.onCabin?.(drawn);
        this.wake();
      });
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
    this.draw(p, night, this.time, 0, down);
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
    const [cw, ch] = this.dots();
    return this.canvas.width === cw && this.canvas.height === ch;
  }

  /** The canvas's own size in pixels: the valley's, or over the lake the screen's. */
  private dots(): [number, number] {
    const picture = this.sharp.target(this.canvas);
    if (!this.full || this.sharp.soft) return picture;
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const most = this.sharp.small ? PHONE_FULL : DESK_FULL;
    const scale = Math.min(devicePixelRatio || 1, Math.sqrt(most / (w * h)));
    const full: [number, number] = [Math.round(w * scale), Math.round(h * scale)];
    return full[0] > picture[0] ? full : picture;
  }

  /** Whether the canvas has the screen's own dots here, above the lake. */
  private crisp(left: number, now: number): boolean {
    if (!this.sharp.small || left < FULL_FROM) return true;
    /* it changes only while the visitor stands */
    return now - this.scrolled < SCROLL_MS ? this.full : left < FULL_NEAR;
  }

  /** True while a phone's page is scrolled over a view that does not change with it: the picture stays as it is. */
  private holds(rests: boolean): boolean {
    const { clientWidth, clientHeight } = this.canvas;
    /* a phone that was turned has a picture of the wrong shape */
    const [w, h] = this.drawnFor;
    return rests && this.ready && this.sharp.small && w === clientWidth && h === clientHeight;
  }

  private size() {
    if (!this.scene || !this.canvas.clientWidth || !this.canvas.clientHeight) return;
    /* pinched bigger: no new pixel budget while Safari is painting the page bigger (hold.ts) */
    if (this.ready && zoomed()) return;
    this.drawnFor = [this.canvas.clientWidth, this.canvas.clientHeight];
    const picture = this.sharp.target(this.canvas);
    const lake = this.sharp.targetOver(this.canvas);
    const dots = this.dots();
    const picked = [...picture, ...lake, ...dots].join();
    if (this.picked !== picked || this.canvas.width !== dots[0] || this.canvas.height !== dots[1]) {
      this.picked = picked;
      this.scene.size(...picture, dots, lake);
    }
  }

  /** What is left of the page below, in screens, how far down to the lake that is, and how much of a screen the way
   *  down takes. */
  private end(): { left: number; goal: number; way: number } {
    const h = innerHeight;
    const max = document.documentElement.scrollHeight - h;
    if (!this.o.room || max <= 0) return { left: 0, goal: 0, way: WAY_DOWN };
    const left = Math.max(0, max - scrollY);
    /* a page that hardly scrolls still begins at the top of the way down */
    const way = Math.min(WAY_DOWN, max / h);
    return { left: left / h, goal: Math.max(0, 1 - left / h / way), way };
  }

  /** The lake's moment, when the camera is on its way down to it. */
  private foot(down: number, time: number, dt: number, still: boolean): Foot | undefined {
    const { room } = this.o;
    if (!room || down <= 0) return undefined;
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const { left, way } = this.end();
    const bottom = room.getBoundingClientRect().bottom;
    return {
      down,
      left: (left * innerHeight) / h,
      behind: ((1 - down) * way * innerHeight) / h,
      word: (bottom - left * innerHeight) / h,
      time,
      dt,
      still,
      pointer: this.point && {
        x: (this.point[0] / w) * 2 - 1,
        y: 1 - (this.point[1] / h) * 2,
      },
      view: { w, h },
    };
  }

  /** Makes the lake ready while the visitor reads, or once they are near it. */
  private ask(left: number) {
    const { scene } = this;
    if (this.asked || !scene || !this.ready || !this.o.room) return;
    if (left > LAKE_AHEAD && performance.now() - this.scrolled < LAKE_QUIET_MS) return;
    this.asked = true;
    const { signal } = this.stop;
    const at = this.o.rest ?? LAKE_AT;
    scene
      .addLake(at, () => signal.aborted)
      .then((drawn) => drawn && this.rehearse(at))
      .catch(() => false)
      .then((drawn) => {
        if (signal.aborted) return;
        this.lake = scene.lakeReady = drawn;
        this.making = false;
        this.o.onLake?.(drawn);
        this.shown.left = -1;
        this.wake();
      });
  }

  /** The page stands still and the lake may be drawn out of sight: "no" for a visitor who has gone, "skip" while there is
   *  nothing to draw on (the picture taken back while it was made ready is drawn again from the start later). */
  private async calm(ms: number): Promise<"go" | "skip" | "no"> {
    const { signal } = this.stop;
    do await new Promise((go) => setTimeout(go, ms));
    while (!signal.aborted && performance.now() - this.scrolled < SCROLL_MS);
    if (signal.aborted || !this.scene) return "no";
    return this.lost || document.hidden || zoomed() || this.frozen ? "skip" : "go";
  }

  /** Draws the lake out of sight, first a piece at a time and then whole, until the graphics card has everything it needs
   *  and draws it quickly enough. Each step is short and none falls into a scroll. False when the visitor has gone. */
  private async rehearse(p: number): Promise<boolean> {
    const { scene } = this;
    if (!scene) return false;
    /** What the visitor sees, over whatever the step left on the canvas. */
    const again = () => this.shown.p >= 0 && this.draw(this.shown.p, this.night, this.time);
    const pieces = scene.pieces();
    /* one at a time; a slow card, whose every picture takes long, gets several together, or the word is late */
    for (let many = 1; pieces.length; ) {
      const t0 = performance.now();
      const now = await this.calm(PIECE_MS);
      if (now === "no") return false;
      const some = pieces.splice(0, many);
      if (now === "skip") continue;
      if (some.filter((piece) => piece()).length) again();
      await scene.through();
      if (performance.now() - t0 > SLOW_MS && performance.now() - this.scrolled > SLOW_MS) many = 8;
    }
    const whole = () => {
      const foot = this.foot(1, this.time, 0, true);
      scene.rehearse({ time: this.time, p, day: 1 - this.night, lean: this.lean, foot });
    };
    for (let n = 0; n < TRIES; n++) {
      const now = await this.calm(TRY_MS);
      if (now === "no") return false;
      if (now === "skip") continue;
      this.making = this.full = true;
      /* the canvas and its pictures get their size first, by themselves */
      if (!n) {
        this.picked = "";
        again();
        await scene.through();
        continue;
      }
      this.sharp.over = true;
      this.size();
      /* the first whole one has every shape to hand over: only the next ones tell how quick it is */
      const found =
        n > 1 &&
        /* a visitor who is there already gets the word as soon as it is quick enough */
        this.sharp.fit(() => {
          whole();
          scene.finish();
        }, this.end().left > LAKE_AHEAD);
      if (n === 1) whole();
      this.sharp.over = false;
      again();
      if (found) break;
      await scene.through();
    }
    return true;
  }

  private draw(p: number, night: number, time: number, dt = 0, down = this.down, still = false) {
    if (!this.scene || this.lost) return;
    this.size();
    const foot = this.foot(down, time, dt, still);
    const visit = this.trip?.now(this.canvas.width / this.canvas.height, !dt);
    this.scene.draw({ time, p, day: 1 - night, lean: this.lean, foot, visit });
    /* lost while it was still loading, or a shader refused: an unpainted canvas is black, never shown */
    if (this.scene.blank()) return this.empty();
    if (this.shown.down !== down) this.o.onDown?.(down);
    if (this.stands !== this.scene.risen) this.o.onWord?.((this.stands = this.scene.risen));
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

  /** The mode: the sun sets or rises from wherever it is now, starting with this picture. */
  private aim(want: number, now: number) {
    if (!this.turn ? want !== Math.round(this.night) : want !== this.turn.to)
      this.turn = { from: this.night, to: want, at: now };
  }

  private light(now: number) {
    if (!this.turn) return;
    const t = skyTurn(now - this.turn.at);
    this.night = this.turn.from + (this.turn.to - this.turn.from) * t;
    if (t >= 1) this.turn = null;
  }

  /** One moment of a page that is at our cabin: the valley while the cabin loads, the way down, then rest. */
  private visiting(now: number, still: boolean, fly: boolean) {
    const want = this.o.night() ? 1 : 0;
    const { trip } = this;
    this.p = 0;
    if (still) {
      /* one picture of the place itself; the photograph of it shows until then */
      this.turn = null;
      this.night = want;
      this.lean = [0, 0];
      const [w, h] = this.sharp.target(this.canvas);
      const same = this.canvas.width === w && this.canvas.height === h;
      if (trip && !(same && this.shown.night === want)) {
        trip.end();
        this.draw(0, want, STILL_TIME);
      }
      return;
    }
    /* someone who starts at the cabin sees its photograph until it can be drawn */
    if (!trip && !fly) return;
    this.aim(want, now);
    const flying = this.turn || trip?.flying;
    const idle = now - this.touched >= IDLE_MS;
    const every = flying ? FLY_FRAME_MS : idle ? IDLE_FRAME_MS : FRAME_MS;
    if (now - this.last >= every - 2) {
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.time += dt;
      this.glide(0, 0, dt);
      this.light(now);
      if (trip?.step(dt)) this.o.onInside?.();
      this.sharp.draw(
        () => this.draw(0, this.night, this.time, dt),
        () => this.scene?.finish()
      );
    }
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (!this.scene || this.lost || this.frozen || document.hidden) return;
    /* woken again when the picture in front goes, or the page is back at its own size */
    if (this.ready && zoomed()) return;
    if (this.resting()) {
      /* the lake is still made ready behind it, so the first scroll (Contact's room lifting) does not wait for it */
      if (!this.o.still()) this.ask(this.end().left);
      return;
    }
    const still = this.o.still();
    if (this.o.visit) return this.visiting(now, still, this.o.visit.fly);
    const { left, goal: down } = this.end();
    this.ask(left);
    /* the lake is in the picture, or will be with the next ones */
    const over = down > 0 || this.down > 0;
    this.sharp.over = this.lake && over;
    this.full = this.making || (this.lake && (over || this.crisp(left, now)));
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
        /* the first picture, or only the light has changed: at once */
        if (this.shown.p < 0 || (stop === this.shown.p && foot === this.shown.down)) {
          this.draw(stop, want, STILL_TIME, 0, foot, true);
        } else {
          this.fading = true;
          this.canvas.setAttribute("data-swap", "");
          setTimeout(() => {
            this.draw(stop, want, STILL_TIME, 0, foot, true);
            this.canvas.removeAttribute("data-swap");
            this.fading = false;
            this.wake();
          }, 240);
        }
      } else if (!this.fading && foot && left !== this.shown.left) {
        /* the word goes with the page, as the links do */
        this.draw(stop, want, STILL_TIME, 0, foot, true);
      }
      this.p = stop;
      this.speed = 0;
      this.lean = [0, 0];
      this.night = want;
      return;
    }

    this.aim(want, now);
    const idle = now - this.touched >= IDLE_MS;
    /* resting (not on the way to a form's next step): fewer pictures look the same */
    const arrived = rest !== undefined && (this.p < 0 || this.p === rest);
    const travels =
      Math.abs(this.speed) > 0.002 || (this.p >= 0 && this.p !== goal) || this.down !== down;
    const flying = this.turn || travels || (down > 0 && !idle);
    const scrolling = now - this.scrolled < SCROLL_MS;
    if (scrolling && this.holds(arrived && !this.turn && !down && !this.down)) {
      this.last = now;
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    /* fewer pixels from the first move until the camera has settled again */
    this.sharp.moving = scrolling || (this.sharp.moving && travels);
    const every = flying ? FLY_FRAME_MS : arrived ? REST_FRAME_MS : idle ? IDLE_FRAME_MS : FRAME_MS;
    if (now - this.last >= every - 2) {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.time += dt;
      if (this.p < 0) {
        this.p = goal;
        this.down = down;
      }
      this.glide(goal, down, dt);
      this.light(now);
      /* over the lake a picture is only timed while nothing goes anywhere */
      this.sharp.hold = this.sharp.over && (scrolling || travels || !!this.scene.rising);
      this.sharp.onWay = scrolling || travels;
      this.sharp.draw(
        () => this.draw(this.p, this.night, this.time, dt),
        () => this.scene?.finish()
      );
    }
    this.raf = requestAnimationFrame(this.frame);
  };
}
