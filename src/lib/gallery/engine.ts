/*
 * When the research gallery is drawn. The page's own scrolling walks the visitor through it: nothing takes the wheel
 * or the finger over, so every way of scrolling works, and the arrows, the keys and the list only scroll the page.
 *
 * - The walk has weight, like the site's valley: it leans into a scroll and settles after it. It lingers at each work.
 * - A far jump from the list does not rush past everything: the picture dips and is there.
 * - Works are hung as the visitor comes near, the next ones first.
 * - While no window is in view the live valley behind it rests (lib/flight/hold.ts), so only one of them works.
 * - It draws softer by itself on a slow device, stops when the tab is hidden or the hall is off the screen, and holds
 *   its picture while the page is pinched bigger.
 */
import { cover, onZoom, zoomed } from "@/lib/flight/hold";
import { Sharpness, type Pace } from "@/lib/flight/sharpness";
import { OUT, WORKS, clamp, indoors, smooth, stand, walked, type Room } from "./plan";
import { GalleryScene } from "./scene";

export interface WalkOptions {
  /** How far the page has scrolled into the hall, in stops. */
  scrolled: () => number;
  /** The part of the picture a work has to itself, where its words stand below it. */
  room: () => Room;
  /** True in dark mode. */
  night: () => boolean;
  /** The first picture is up. */
  onReady: () => void;
  /** Where the visitor is now, in stops, whenever it changes. */
  onWalk: (p: number) => void;
}

/** The light is already worked out, so a phone can draw the lettering crisply. */
const PHONE: Pace = { start: 900_000, max: 1_500_000, min: 200_000, slowMs: 8, fastMs: 3.5 };
const FLY_MS = 1000 / 60;
const REST_MS = 1000 / 24;
const PULL = 34;
const DRAG = 11.6;
const TURN_MS = 1400;
/** Farther than this in one go is a jump. */
const JUMP = 2.2;
const DIP_MS = 220;

export class Walk {
  private scene: GalleryScene | null = null;
  private stop = new AbortController();
  private sharp = new Sharpness(PHONE);
  private raf = 0;
  private last = 0;
  private p = -1;
  private speed = 0;
  private day: number;
  private turn: { from: number; to: number; at: number } | null = null;
  private turning = false;
  private lean: [number, number] = [0, 0];
  private pointer: [number, number] = [0, 0];
  private shown = -1;
  private ready = false;
  private dipping = false;
  private uncover: (() => void) | null = null;
  private frozen = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private family: string,
    private o: WalkOptions
  ) {
    this.day = o.night() ? 0 : 1;
  }

  /** False when this device cannot draw it. */
  async start(): Promise<boolean> {
    const { small, soft } = this.sharp;
    try {
      const scene = await GalleryScene.load(
        this.canvas,
        small,
        soft,
        this.family,
        this.day ? "day" : "dusk"
      );
      if (this.stop.signal.aborted) {
        scene.dispose();
        return false;
      }
      this.scene = scene;
    } catch {
      return false;
    }
    const { signal } = this.stop;
    const wake = () => this.wake();
    for (const type of ["scroll", "resize", "pointermove", "keydown"] as const)
      addEventListener(type, wake, { passive: true, signal });
    document.addEventListener("visibilitychange", wake, { signal });
    this.canvas.addEventListener("webglcontextrestored", wake, { signal });
    onZoom(wake, signal);
    addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "mouse")
          this.pointer = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
      },
      { passive: true, signal }
    );
    /* for the picture scripts: draw one exact moment and hold it */
    (window as unknown as { __walk?: unknown }).__walk = (
      p: number | null,
      day = 1,
      time = 20,
      room?: Room,
      hold?: number
    ) => {
      this.frozen = p !== null;
      if (p === null) return this.wake();
      this.day = day;
      this.p = p;
      this.draw(time, room, hold);
    };
    this.wake();
    return true;
  }

  wake() {
    if (!this.raf && this.scene) this.raf = requestAnimationFrame(this.frame);
  }

  dispose() {
    this.stop.abort();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.uncover?.();
    this.uncover = null;
    this.scene?.dispose();
    this.scene = null;
  }

  /** The works nearest the visitor first, then the rest of the way. */
  private hangNext() {
    const { scene } = this;
    if (!scene) return;
    const at = clamp(Math.round(this.p), 1, WORKS.length);
    const order = [...WORKS.keys()].sort((a, b) => Math.abs(a + 1.4 - at) - Math.abs(b + 1.4 - at));
    const next = order.map((i) => WORKS[i]).find((k) => !this.hung.has(k));
    if (!next || this.hanging) return;
    this.hanging = true;
    this.hung.add(next);
    scene
      .hang(next, this.o.night() ? "dusk" : "day")
      .catch(() => {
        /* a lost connection: its words stand without it, and it is asked for again a little later */
        setTimeout(() => this.hung.delete(next), 4000);
      })
      .finally(() => {
        this.hanging = false;
        this.shown = -1;
        this.wake();
      });
  }
  private hung = new Set<string>();
  private hanging = false;

  private draw(time: number, room = this.o.room(), hold?: number) {
    const { scene, canvas } = this;
    if (!scene || !canvas.clientWidth) return;
    if (!(this.ready && zoomed())) {
      const [w, h] = this.sharp.target(canvas);
      if (canvas.width !== w || canvas.height !== h) scene.size(w, h);
    }
    const pose = stand(this.p, canvas.clientWidth / canvas.clientHeight, room);
    scene.draw({ pose, p: this.p, day: this.day, time, lean: this.lean, hold });
    if (this.shown !== this.p) {
      this.shown = this.p;
      this.o.onWalk(this.p);
    }
    const inside = indoors(this.p);
    if (inside && !this.uncover) this.uncover = cover();
    if (!inside && this.uncover) {
      this.uncover();
      this.uncover = null;
    }
    if (!this.ready) {
      this.ready = true;
      this.o.onReady();
    }
  }

  /** Dips the picture, moves, and brings it back. */
  private jump(to: number) {
    this.dipping = true;
    this.canvas.dataset.dip = "";
    this.o.onWalk(-9);
    setTimeout(() => {
      this.p = to;
      this.speed = 0;
      this.dipping = false;
      delete this.canvas.dataset.dip;
      this.wake();
    }, DIP_MS);
  }

  private light(now: number) {
    const want = this.o.night() ? 0 : 1;
    if (!this.turning && !this.turn && want !== this.day) {
      /* the other light is fetched first, then it turns */
      this.turning = true;
      this.scene
        ?.turnTo(want ? "day" : "dusk")
        .then(
          () => {
            this.turn = { from: this.day, to: want, at: performance.now() };
          },
          () => {}
        )
        .finally(() => {
          this.turning = false;
          this.wake();
        });
    }
    if (this.turn) {
      const t = clamp((now - this.turn.at) / TURN_MS);
      this.day = this.turn.from + (this.turn.to - this.turn.from) * smooth(t);
      if (t >= 1) this.turn = null;
    }
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (!this.scene || this.frozen || document.hidden || this.dipping) return;
    if (this.ready && zoomed()) return;
    const s = this.o.scrolled();
    /* out in the valley: nothing of the hall is left to draw */
    if (this.ready && s > OUT + 0.02 && this.p >= OUT - 0.001) {
      this.p = OUT;
      return;
    }
    const goal = walked(s);
    if (this.p < 0) this.p = goal;
    if (Math.abs(goal - this.p) > JUMP) return this.jump(goal);
    const moving = Math.abs(goal - this.p) > 0.0004 || Math.abs(this.speed) > 0.001;
    if (now - this.last >= (moving || this.turn || this.scene.busy ? FLY_MS : REST_MS) - 2) {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      for (let n = 0; n < 4; n++) {
        this.speed += ((goal - this.p) * PULL - this.speed * DRAG) * (dt / 4);
        this.p += this.speed * (dt / 4);
      }
      if (Math.abs(goal - this.p) < 0.0004 && Math.abs(this.speed) < 0.001) {
        this.p = goal;
        this.speed = 0;
      }
      this.p = clamp(this.p, 0, OUT);
      const k = 1 - Math.exp(-dt * 2.4);
      this.lean = [
        this.lean[0] + (this.pointer[0] - this.lean[0]) * k,
        this.lean[1] + (this.pointer[1] - this.lean[1]) * k,
      ];
      this.light(now);
      this.sharp.draw(
        () => this.draw(now / 1000),
        () => this.scene?.finish()
      );
      this.hangNext();
    }
    this.raf = requestAnimationFrame(this.frame);
  };
}
