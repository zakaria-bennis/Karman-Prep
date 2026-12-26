/*
 * When the museum is drawn. The page's own scrolling walks the visitor through it: nothing takes the wheel or the
 * finger over, so every way of scrolling works.
 *
 * - The walk follows the scroll closely, with just enough weight that a mouse wheel's steps run together.
 * - A far jump from the list does not rush past everything: the picture dips and is there.
 * - Exhibits come in as the visitor nears them, the next ones first.
 * - The live valley behind the site rests while the hall covers it (lib/flight/hold.ts).
 * - It draws softer by itself on a slow device, rests when nothing moves or the tab is hidden, and holds its picture
 *   while the page is pinched bigger.
 */
import { cover, onZoom, zoomed } from "@/lib/flight/hold";
import { Sharpness, type Pace } from "@/lib/flight/sharpness";
import {
  STOPS,
  WORKS,
  MEND,
  apart,
  clamp,
  landed,
  landing,
  mending,
  risen,
  rising,
  smooth,
  stand,
  walked,
  type Passage,
  type Pose,
  type Room,
} from "./plan";
import { Museum, type Hour, type Moment } from "./scene";

export interface WalkOptions {
  /** How far the page has scrolled, in stops. */
  scrolled: () => number;
  /** The part of the picture a work has to itself, where its words stand below it. */
  room: () => Room;
  /** True in dark mode. */
  night: () => boolean;
  /** Only the entrance, waiting under another page of the site until the visitor falls in (ride.ts). */
  below?: boolean;
  /** The first picture is up; with `whole`, only once the exhibits near the visitor stand in it. */
  onReady: () => void;
  whole?: boolean;
  /** The visitor has just come through the ceiling: its pieces lie about, and then float back up. */
  landed?: boolean;
  /** On the way in or out: how much of the page above is there, 1 all of it, 0 none. */
  onPage?: (page: number) => void;
  /** Where the visitor is now, in stops, whenever it changes. */
  onWalk: (p: number) => void;
}

/** The light is already worked out, so a phone can draw the lettering crisply. */
const PHONE: Pace = { start: 900_000, max: 1_500_000, min: 220_000, slowMs: 8, fastMs: 3.5 };
/** How quickly the walk catches up with the scroll: most of the way in a tenth of a second. */
const FOLLOW = 15;
const TURN_MS = 1200;
/** Farther than this in one go is a jump. */
const JUMP = 2.4;
const DIP_MS = 200;
/** The pieces lie still for this long before they rise. */
const REST = 0.7;
/** Leaving waits this long for the pieces and the roof. */
const BURST_MS = 1500;
/** Landed, bar the last few millimeters: the next page may be asked for, since it takes a moment to come. */
const EARLY = 0.1;
/** The longest wait for the exhibits near the visitor. */
const WHOLE_MS = 2500;
/** A phone keeps the exhibits this many stops away. */
const KEPT = 2.6;

/** What there is to see of the broken ceiling at one moment of the way. */
const seen = (now: Passage, up: boolean, at: Pose): NonNullable<Moment["broken"]> => ({
  sky: now.sky,
  film: Math.max(0, now.broken),
  up,
  blow: now.broken,
  floor: now.floor,
  turn: at.turn,
  out: at.out,
});

export class Walk {
  private museum: Museum | null = null;
  private stop = new AbortController();
  private sharp = new Sharpness(PHONE);
  private raf = 0;
  private last = 0;
  private p = Number.NaN;
  private day: number;
  private turn: { from: number; to: number; at: number } | null = null;
  private turning = false;
  private lean: [number, number] = [0, 0];
  private pointer: [number, number] = [0, 0];
  private ready = false;
  private began = 0;
  private dipping = false;
  private stale = true;
  private uncover: (() => void) | null = null;
  private frozen = false;
  private hanging = false;
  private waiting = new Set<string>();
  /** Where the ceiling mends itself, and for how long already. */
  private mend: { at: Pose; t: number } | null = null;
  /** On the way in or out through the roof: the seconds so far, or held where it begins or ends. */
  private way: {
    down: boolean;
    t: number;
    /** How long it takes, known from the first picture on. */
    long: number;
    held: boolean;
    done: () => void;
  } | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private o: WalkOptions
  ) {
    this.day = o.night() ? 0 : 1;
    if (o.below) this.hold();
  }

  /** High above the roof, waiting. */
  private hold() {
    this.way = { down: true, t: 0, long: Infinity, held: true, done: () => {} };
    this.stale = true;
  }

  /** Falls in through the roof; done as the visitor comes to stand. */
  land = () => this.travel(true);
  /** Jumps up through the roof; done once back at the page. */
  async rise() {
    await Promise.race([this.burst(), new Promise((r) => setTimeout(r, BURST_MS))]);
    this.mend = null;
    await this.travel(false);
  }

  /** Fetches what the way out needs, ahead of time. */
  burst(): Promise<void> {
    return (this.museum?.open("burst", true) ?? Promise.resolve()).catch(() => {});
  }

  /** Back on the floor at once. */
  settle() {
    this.way = null;
    this.stale = true;
    this.wake();
  }

  private travel(down: boolean): Promise<void> {
    this.uncover ??= cover();
    return new Promise((done) => {
      this.way = { down, t: 0, long: Infinity, held: false, done };
      this.last = performance.now();
      this.wake();
    });
  }

  /** What the visitor sees once they stand, for the page that carries on from here. */
  picture(): string {
    const { way } = this;
    this.way = { down: true, t: Infinity, long: 0, held: true, done: () => {} };
    this.draw();
    this.way = way;
    this.stale = true;
    return this.canvas.toDataURL("image/jpeg", 0.92);
  }

  private get hour(): Hour {
    return this.o.night() ? "dusk" : "day";
  }

  /** False when this device cannot draw it. */
  async start(): Promise<boolean> {
    try {
      const { small, soft } = this.sharp;
      const museum = await Museum.load(this.canvas, small, soft, this.day ? "day" : "dusk");
      if (this.stop.signal.aborted) {
        museum.dispose();
        return false;
      }
      this.museum = museum;
      museum.onNews = () => {
        this.stale = true;
        this.wake();
      };
      if (this.o.below || this.o.landed) await museum.open("fall", !!this.o.below);
      if (this.stop.signal.aborted) return false;
    } catch {
      if (this.museum && this.o.landed) return this.begin();
      this.museum?.dispose();
      this.museum = null;
      return false;
    }
    return this.begin();
  }

  private begin(): boolean {
    const { signal } = this.stop;
    const wake = () => this.wake();
    const fresh = () => {
      this.stale = true;
      this.wake();
    };
    for (const type of ["scroll", "keydown", "click"] as const)
      addEventListener(type, wake, { passive: true, signal });
    addEventListener("resize", fresh, { signal });
    document.addEventListener("visibilitychange", fresh, { signal });
    this.canvas.addEventListener("webglcontextrestored", fresh, { signal });
    onZoom(fresh, signal);
    new MutationObserver(wake).observe(document.getElementById("ks") ?? document.body, {
      attributes: true,
      attributeFilter: ["data-mode"],
    });
    addEventListener(
      "pointermove",
      (e) => {
        if (this.o.below) return;
        if (e.pointerType !== "mouse") return;
        this.pointer = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
        this.wake();
      },
      { passive: true, signal }
    );
    /* for the picture scripts: draw one exact moment and hold it; true once everything in it stands */
    (window as unknown as { __walk?: unknown }).__walk = (
      p: number | null,
      day = 1,
      seconds = 99,
      room?: Room
    ) => {
      this.frozen = p !== null;
      if (p === null) return this.wake();
      this.day = day;
      this.p = p;
      WORKS.forEach((key) => this.museum?.show(key, seconds));
      this.draw(room);
      this.hangNext();
      return WORKS.every((key, i) => Math.abs(apart(p, i + 1)) > 2 || this.museum?.has(key));
    };
    if (!this.o.below) this.uncover = cover();
    this.began = performance.now();
    this.wake();
    return true;
  }

  wake() {
    if (!this.raf && this.museum) this.raf = requestAnimationFrame(this.frame);
  }

  dispose() {
    this.stop.abort();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.uncover?.();
    this.uncover = null;
    this.museum?.dispose();
    this.museum = null;
  }

  /** The nearest exhibits first, those ahead before those behind. */
  private hangNext() {
    const { museum } = this;
    if (!museum || this.hanging) return;
    const far = (i: number) => Math.abs(apart(this.p + 0.4, i + 1));
    if (museum.small) WORKS.forEach((key, i) => far(i) > KEPT + 0.8 && museum.drop(key));
    const next = [...WORKS.keys()]
      .filter((i) => !museum.has(WORKS[i]) && !this.waiting.has(WORKS[i]))
      .filter((i) => !(museum.small || this.o.below) || far(i) < KEPT)
      .sort((a, b) => far(a) - far(b))[0];
    if (next === undefined) return;
    const key = WORKS[next];
    this.hanging = true;
    museum
      .hang(key, this.hour)
      .catch(() => {
        /* a lost connection: its words stand without it, and it is asked for again a little later */
        this.waiting.add(key);
        setTimeout(() => {
          this.waiting.delete(key);
          this.wake();
        }, 4000);
      })
      .finally(() => {
        this.hanging = false;
        this.stale = true;
        this.wake();
        if (this.frozen) this.hangNext();
      });
  }

  private draw(room = this.o.room()) {
    const { museum, canvas } = this;
    if (!museum || !canvas.clientWidth) return;
    if (!(this.ready && zoomed())) {
      const [w, h] = this.sharp.target(canvas);
      if (canvas.width !== w || canvas.height !== h) museum.size(w, h);
    }
    const { way } = this;
    const standing = stand(this.p, canvas.clientWidth / canvas.clientHeight, room);
    let pose = standing;
    let broken: Moment["broken"];
    if (way) {
      way.long = (way.down ? landed : risen)(standing);
      const now = (way.down ? landing : rising)(Math.min(way.t, way.long), standing);
      pose = now.pose;
      broken = seen(now, !way.down, standing);
      this.o.onPage?.(now.page);
    } else if (this.o.landed && !this.ready) {
      /* the picture the last page ended with, until this one shows the same */
      this.mend = { at: standing, t: -REST };
    }
    if (this.mend) {
      const { at, t } = this.mend;
      const now = landing(landed(at), at);
      const more = t + REST;
      broken = {
        ...seen(now, false, at),
        film: mending(Math.max(0, t), now.broken),
        blow: now.broken + more,
        floor: now.floor + more,
      };
    }
    museum.draw({ pose, p: this.p, day: this.day, lean: this.lean, broken });
    this.o.onWalk(this.p);
    if (!this.ready && this.complete()) {
      this.ready = true;
      this.o.onReady();
    }
  }

  private complete(): boolean {
    if (!this.o.whole || performance.now() - this.began > WHOLE_MS) return true;
    return WORKS.every(
      (key, i) => Math.abs(apart(this.p + 0.4, i + 1)) >= KEPT || this.museum?.has(key)
    );
  }

  /** Dips the picture, moves, and brings it back. */
  private jump(to: number) {
    this.dipping = true;
    this.canvas.dataset.dip = "";
    this.o.onWalk(this.p - STOPS / 2 + 0.5);
    setTimeout(() => {
      this.p = to;
      this.dipping = false;
      this.stale = true;
      delete this.canvas.dataset.dip;
      this.wake();
    }, DIP_MS);
  }

  private light(now: number) {
    const want = this.o.night() ? 0 : 1;
    if (!this.turning && !this.turn && want !== this.day) {
      /* the other light is fetched first, then it turns */
      this.turning = true;
      this.museum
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
      if (t >= 1) {
        this.museum?.forget(this.turn.to ? "dusk" : "day");
        this.turn = null;
      }
    }
  }

  private frame = (now: number) => {
    this.raf = 0;
    const { museum } = this;
    if (!museum || this.frozen || document.hidden || this.dipping) return;
    if (this.ready && zoomed()) return;
    const goal = walked(this.o.scrolled());
    if (Number.isNaN(this.p)) this.p = goal;
    /* the page went back to its middle by whole laps: the same place */
    const laps = Math.round((goal - this.p) / STOPS);
    if (laps && Math.abs(goal - this.p - laps * STOPS) < JUMP) this.p += laps * STOPS;
    if (Math.abs(goal - this.p) > JUMP) return this.jump(goal);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const before = this.p;
    this.p += (goal - this.p) * (1 - Math.exp(-dt * FOLLOW));
    if (Math.abs(goal - this.p) < 0.0003) this.p = goal;
    const k = 1 - Math.exp(-dt * 2.6);
    const drift = this.pointer.map((v, i) => (v - this.lean[i]) * k);
    this.lean = [this.lean[0] + drift[0], this.lean[1] + drift[1]];
    const leaning = Math.abs(drift[0]) + Math.abs(drift[1]) > 0.00025;
    this.light(now);
    const busy = museum.play(this.p, dt);
    const { way } = this;
    if (way && !way.held) way.t += dt;
    if (this.mend && this.ready) {
      this.mend.t += dt;
      if (this.mend.t >= MEND) this.mend = null;
    }
    const moving =
      busy ||
      !!(way && !way.held) ||
      !!this.mend ||
      leaning ||
      !!this.turn ||
      this.p !== before ||
      this.p !== goal ||
      this.stale;
    if (moving) {
      this.stale = false;
      this.sharp.draw(
        () => this.draw(),
        () => museum.finish()
      );
    }
    if (way?.down && !way.held && way.t >= way.long - EARLY) way.done();
    if (way && !way.held && way.t >= way.long) {
      /* it stays like this until the page is gone */
      way.held = true;
      way.done();
    }
    this.hangNext();
    if (moving) this.raf = requestAnimationFrame(this.frame);
  };
}
