/*
 * When the museum is drawn, and how the visitor gets from one exhibit to the next: Gallery.tsx says where they are going
 * (gesture.ts), and the walk takes them there.
 *
 * - A far jump (a link to another study) does not rush past everything: the picture dips and is there.
 * - Exhibits come in as the visitor nears them, the next ones first.
 * - The live valley behind the site rests while the hall covers it (lib/flight/hold.ts).
 * - It draws softer by itself on a slow device, rests when nothing moves or the tab is hidden, and holds its picture
 *   while the page is pinched bigger.
 */
import { cover, onZoom, zoomed } from "@/lib/flight/hold";
import { Sharpness, type Pace } from "@/lib/flight/sharpness";
import { skyTurn } from "@/lib/themes/sky-turn";
import {
  WORKS,
  begun,
  follow,
  landed,
  landing,
  lid,
  risen,
  rising,
  stand,
  type Room,
} from "./plan";
import type { Eye } from "./eye";
import type { Museum } from "./scene";

export interface WalkOptions {
  /** Where the visitor is going, in stops. */
  goal: () => number;
  /** The part of the picture a work has to itself, where its words stand below it. */
  room: () => Room;
  /** True in dark mode. */
  night: () => boolean;
  /** Only the entrance, waiting under another page of the site until the visitor falls in (ride.ts). */
  below?: boolean;
  /** The first picture is up. */
  onReady: () => void;
  /** On the way through the ceiling: where the page above ends in the picture, 1 at the bottom, 0 gone. */
  onLid?: (edge: number) => void;
  /** Where the visitor is now, in stops, whenever it changes. */
  onWalk: (p: number) => void;
}

/** The light is already worked out, so a phone can draw the lettering crisply. */
const PHONE: Pace = { start: 900_000, max: 1_500_000, min: 560_000, slowMs: 13, fastMs: 6 };
const DESK: Pace = { start: 2_600_000, max: 3_600_000, min: 900_000, slowMs: 26, fastMs: 9 };
/** Farther than this in one go is a jump. */
const JUMP = 2.4;
const DIP_MS = 200;
/** A picture that took this long held everything else up. */
const HELD_MS = 90;
/** Landed, bar the last few millimeters: the next page may be asked for, since it takes a moment to come. */
const EARLY = 0.1;
/** The exhibits this many stops away are brought in, and from how far away they are let go of again: all of them are too
 *  much for a phone's memory. */
const NEAR = { phone: 2.6, desk: 3.6 };
const GONE = { phone: 3.4, desk: Infinity };
/** This close to a stop, the visitor stands. */
const STANDS = 0.02;

export class Walk {
  private museum: Museum | null = null;
  private stop = new AbortController();
  private sharp = new Sharpness(PHONE, DESK);
  private raf = 0;
  private last = 0;
  private held = -Infinity;
  private p = Number.NaN;
  private pace = 0;
  private day: number;
  private turn: { from: number; to: number; at: number } | null = null;
  private turning = false;
  private lean: [number, number] = [0, 0];
  private pointer: [number, number] = [0, 0];
  private ready = false;
  private dipping = false;
  private stale = true;
  private uncover: (() => void) | null = null;
  private frozen = false;
  private hanging = false;
  private waiting = new Set<string>();
  /** On the way in or out through the ceiling: the seconds so far, or held above it. */
  private way: {
    down: boolean;
    t: number;
    /** How long it takes, known from the first picture on. */
    long: number;
    /** How much of the screen the page above has given up already. */
    up: number;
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

  /** Above the ceiling, waiting. */
  private hold() {
    this.way = { down: true, t: 0, long: Infinity, up: 0, held: true, done: () => {} };
    this.stale = true;
  }

  /** Falls in through the ceiling, the page above already up by `up`; done as the visitor comes to stand. */
  land = (up: number) => this.travel(true, up);
  /** Jumps up through the ceiling; done once above it. */
  rise = () => this.travel(false);

  /** Back on the floor at once. */
  settle() {
    this.way = null;
    this.stale = true;
    this.wake();
  }

  private travel(down: boolean, up = 0): Promise<void> {
    this.uncover ??= cover();
    return new Promise((done) => {
      this.way = { down, t: 0, long: Infinity, up, held: false, done };
      this.last = performance.now();
      this.wake();
    });
  }

  /** What the visitor sees once they stand, for the page that carries on from here. */
  picture(): string {
    this.standing();
    return this.canvas.toDataURL("image/jpeg", 0.92);
  }

  /** The same, written away from the page's own work: it took a tenth of a second. */
  async photograph(): Promise<string> {
    this.standing();
    const file = await new Promise<Blob | null>((done) =>
      this.canvas.toBlob(done, "image/jpeg", 0.92)
    );
    if (!file) return "";
    return new Promise((done) => {
      const read = new FileReader();
      read.onload = () => done(String(read.result));
      read.onerror = () => done("");
      read.readAsDataURL(file);
    });
  }

  private standing() {
    const { way } = this;
    this.way = null;
    this.draw();
    this.way = way;
    this.stale = true;
  }

  /** False when this device cannot draw it. */
  async start(): Promise<boolean> {
    try {
      const { small, soft } = this.sharp;
      /* the 3D engine comes after the page's own code: with it, every button waited for its 186 KB */
      const { Museum } = await import("./scene");
      if (this.stop.signal.aborted) return false;
      const hour = this.day ? "day" : "dusk";
      const museum = await Museum.load(this.canvas, small, soft, hour, !!this.o.below);
      if (this.stop.signal.aborted) {
        museum.dispose();
        return false;
      }
      this.museum = museum;
      museum.onNews = () => {
        this.stale = true;
        this.wake();
      };
    } catch {
      return false;
    }
    const { signal } = this.stop;
    const wake = () => this.wake();
    const fresh = () => {
      this.stale = true;
      this.wake();
    };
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
      seconds?: number,
      room?: Room,
      photo?: boolean,
      eye?: Eye
    ) => {
      this.frozen = p !== null;
      if (this.frozen) this.museum?.rest(true);
      if (p === null) return this.wake();
      this.day = day;
      this.p = p;
      WORKS.forEach((key) => this.museum?.show(key, seconds));
      this.draw(room, photo, eye);
      this.hangNext();
      return WORKS.every((key, i) => Math.abs(p - i - 1) > 2 || this.museum?.has(key));
    };
    Object.assign((window as unknown as { __walk: object }).__walk, { museum: this.museum });
    if (!this.o.below) this.uncover = cover();
    this.wake();
    return true;
  }

  /** How much of the way to where the visitor is going is still to go, up to 1. */
  get left(): number {
    return Math.min(1, Math.abs(this.o.goal() - this.p) || 0);
  }

  /** When a picture last held the page up, in the browser's milliseconds. */
  get heldUp(): number {
    const now = performance.now();
    return this.raf && now - this.last > HELD_MS ? now : this.held;
  }

  wake() {
    if (this.raf || !this.museum) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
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

  /** The nearest exhibits first, and of two as near the one ahead, and only while the visitor stands. */
  private hangNext() {
    const { museum } = this;
    if (!museum || this.hanging || this.o.below) return;
    if (!this.frozen && this.left > STANDS) return;
    const size = museum.small ? "phone" : "desk";
    const far = (i: number) => Math.abs(i + 1 - this.p - 0.4);
    WORKS.forEach((key, i) => far(i) > GONE[size] && museum.drop(key));
    const next = [...WORKS.keys()]
      .filter((i) => !museum.has(WORKS[i]) && !this.waiting.has(WORKS[i]))
      .filter((i) => far(i) < NEAR[size])
      .sort((a, b) => far(a) - far(b))[0];
    if (next === undefined) return;
    const key = WORKS[next];
    this.hanging = true;
    museum
      .hang(key)
      .catch((e: unknown) => {
        if (this.stop.signal.aborted) return;
        /* a lost connection: its words stand without it, and it is asked for again a little later */
        console.error(`museum: ${key}`, e);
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

  private draw(room = this.o.room(), photo?: boolean, eye?: Eye) {
    const { museum, canvas } = this;
    if (!museum || !canvas.clientWidth) return;
    if (!(this.ready && zoomed())) {
      const [w, h] = this.sharp.target(canvas);
      if (canvas.width !== w || canvas.height !== h) museum.size(w, h);
    }
    const { way } = this;
    const standing = stand(this.p, canvas.clientWidth / canvas.clientHeight, room);
    let pose = standing;
    if (way?.up) {
      way.t += begun(way.up, standing);
      way.up = 0;
    }
    if (way) pose = (way.down ? landing : rising)(way.t, pose);
    museum.draw({ pose, p: this.p, day: this.day, lean: this.lean, through: !!way, photo, eye });
    if (way) {
      way.long = (way.down ? landed : risen)(standing);
      this.o.onLid?.(lid(pose));
    }
    this.o.onWalk(this.p);
    if (!this.ready) {
      this.ready = true;
      this.o.onReady();
    }
  }

  /** Dips the picture, moves, and brings it back. */
  private jump(to: number) {
    this.dipping = true;
    this.canvas.dataset.dip = "";
    /* nowhere: no words show */
    this.o.onWalk(-1);
    setTimeout(() => {
      this.p = to;
      this.pace = 0;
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
      const t = skyTurn(now - this.turn.at);
      this.day = this.turn.from + (this.turn.to - this.turn.from) * t;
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
    const goal = this.o.goal();
    if (Number.isNaN(this.p)) this.p = goal;
    if (Math.abs(goal - this.p) > JUMP) return this.jump(goal);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    if (now - this.last > HELD_MS) this.held = now;
    this.last = now;
    const before = this.p;
    [this.p, this.pace] = follow(this.p, this.pace, goal, dt);
    const k = 1 - Math.exp(-dt * 2.6);
    const drift = this.pointer.map((v, i) => (v - this.lean[i]) * k);
    this.lean = [this.lean[0] + drift[0], this.lean[1] + drift[1]];
    const leaning = Math.abs(drift[0]) + Math.abs(drift[1]) > 0.00025;
    this.light(now);
    /* under another page the exhibits stay stills: they come to life for a visitor who stands there */
    const busy = !this.o.below && museum.play(this.p, dt);
    const { way } = this;
    if (way && !way.held) way.t += dt;
    const stands = this.left <= STANDS && !way;
    museum.rest(stands);
    const moving =
      busy ||
      (stands && museum.warming) ||
      !!(way && !way.held) ||
      leaning ||
      !!this.turn ||
      this.p !== before ||
      this.p !== goal ||
      this.stale;
    if (moving) {
      this.stale = false;
      /* timing a picture makes the next one late; and it says nothing while the exhibits are photographs, or while
         something is built in it */
      if (stands && busy && !museum.warming)
        this.sharp.draw(
          () => this.draw(),
          () => museum.finish()
        );
      else this.draw();
    }
    if (way?.down && !way.held && way.t >= way.long - EARLY) way.done();
    if (way && !way.held && way.t >= way.long) {
      /* down, the visitor stands; up, they stay out of sight until the page is gone */
      if (way.down) this.way = null;
      else way.held = true;
      way.done();
    }
    this.hangNext();
    if (moving) this.raf = requestAnimationFrame(this.frame);
  };
}
