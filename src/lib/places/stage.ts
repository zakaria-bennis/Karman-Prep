/*
 * The one live place on the page, kept between screens: whichever backdrop was mounted last shows it, and when
 * that one leaves it goes back to the one before (a quiz opens over the portal and closes again) or waits a
 * moment for the next screen. So nothing ever starts again in front of the student.
 *
 * It never shows a spinner or a blank: the backdrop's own still picture (places.css) is the place's first moment,
 * and it stays wherever the place cannot be drawn: reduced motion, data saver, no graphics card, no network.
 */
import { behind, onLayers, onZoom, show, whenMade, zoomed } from "@/lib/flight/hold";
import { Sharpness } from "@/lib/flight/sharpness";
import { onStrain, strained } from "@/lib/flight/strain";
import { MOTION_EVENT, prefersStill } from "@/lib/painting/motion";
import { loadAhead, skyTurn } from "@/lib/themes/sky-turn";
import type { Place } from "./kit";
import { PLACES } from "./places";
import { PLACE_ATTR, placeOf, setPlace } from "./today";

/** How long the place waits, off the page, for the next screen before it is put away. */
const PARK_MS = 4000;
/** 30 pictures a second, 20 once nothing has been touched for a minute: a long exam must not warm the phone. */
const FRAME_MS = 1000 / 30;
const IDLE_FRAME_MS = 1000 / 20;
const IDLE_MS = 60_000;
/** While the light turns between day and night, every picture counts. */
const TURN_FRAME_MS = 1000 / 60;

/** The page flag a test sets (before the page loads) to see the place live. */
export const LIVE_IN_TESTS = "kpPlaceInTests";

const root = () => document.documentElement;
const dayNow = () => (root().getAttribute("data-kp-mode") === "dark" ? 0 : 1);

/** A data saver keeps the still picture; so does a browser driven by a test, unless the test asks, because
 *  drawing a landscape with no graphics card slows every test on the page. */
function stillOnly(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (c?.saveData) return true;
  if (navigator.webdriver !== true) return false;
  return (window as unknown as Record<string, unknown>)[LIVE_IN_TESTS] !== true;
}

/** Resolves once everything the page itself asked for is there and the browser has a free moment: at once for a screen
 *  opened from another. */
async function pageIsIn(): Promise<void> {
  if (document.readyState !== "complete")
    await new Promise<void>((go) => addEventListener("load", () => go(), { once: true }));
  await new Promise<void>((go) =>
    typeof requestIdleCallback === "function"
      ? requestIdleCallback(() => go(), { timeout: 1500 })
      : setTimeout(go, 200)
  );
}

const watchers = new Set<(picture: HTMLCanvasElement) => void>();

/** Calls `fn` right after each picture is drawn, the only moment its pixels can be copied (the skills tile's
 *  windows show the place behind the page). Returns the way to stop. */
export function eachPicture(fn: (picture: HTMLCanvasElement) => void): () => void {
  watchers.add(fn);
  return () => watchers.delete(fn);
}

class Stage {
  readonly el = document.createElement("div");
  private canvas = document.createElement("canvas");
  private place: Place | null = null;
  private asked = false;
  private on = false;
  /** The other light's still picture has been asked for. */
  private ahead = false;
  private sharp = new Sharpness();
  private gone = new AbortController();
  private raf = 0;
  private last = 0;
  private touched = 0;
  /** Seconds the place has been moving; it stops while the page is hidden, so nothing leaps on return. */
  private time = 0;
  private day = dayNow();
  /** It has been covered since it was last drawn. */
  private under = false;
  private turn: { from: number; to: number; at: number } | null = null;
  private lean: [number, number] = [0, 0];
  private pointer: [number, number] = [0, 0];

  constructor() {
    this.el.className = "kp-place-stage";
    this.el.append(this.canvas);
    const { signal } = this.gone;
    const wake = () => this.wake();
    const modes = new MutationObserver(wake);
    modes.observe(root(), { attributes: true, attributeFilter: ["data-kp-mode"] });
    signal.addEventListener("abort", () => modes.disconnect());
    addEventListener(MOTION_EVENT, wake, { signal });
    matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", wake, { signal });
    document.addEventListener("visibilitychange", returned, { signal });
    onZoom(wake, signal);
    signal.addEventListener("abort", onLayers(wake));
    signal.addEventListener("abort", onStrain(wake));
    for (const type of ["pointerdown", "keydown", "scroll", "resize"] as const)
      addEventListener(type, wake, { passive: true, signal });
    addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "mouse")
          this.pointer = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
        this.touched = performance.now();
      },
      { passive: true, signal }
    );
    // the graphics card was taken away (a phone short of memory): the still, until it is given back
    this.canvas.addEventListener("webglcontextlost", () => this.show(false), { signal });
    this.canvas.addEventListener("webglcontextrestored", wake, { signal });
  }

  /** Something changed (the screen, the mode, the still choice): look again. */
  wake() {
    this.touched = performance.now();
    const still = prefersStill();
    this.el.toggleAttribute("data-still", still);
    if (still) return this.otherStill();
    if (!this.asked) {
      this.asked = true;
      void this.start();
    }
    if (!this.raf && this.place) {
      this.last = 0;
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  /** The still picture is all there is: the other light's is fetched before the switch is pressed. */
  private otherStill() {
    const host = this.el.parentElement;
    if (!host || this.ahead) return;
    this.ahead = true;
    const other = getComputedStyle(host).getPropertyValue(
      dayNow() ? "--place-night" : "--place-day"
    );
    const url = /url\("?([^")]+)"?\)/.exec(other)?.[1];
    if (url) loadAhead(url);
  }

  private async start() {
    // a browser without 3D keeps the still, and need not fetch what it cannot draw
    if (typeof WebGL2RenderingContext === "undefined") return this.otherStill();
    const at = Number(root().getAttribute(PLACE_ATTR)) || 0;
    // its pictures are up to a megabyte: the page's own words, code and pictures come down first
    await pageIsIn();
    if (this.gone.signal.aborted) return;
    // under the Library's sky nobody sees it: the sky is made first
    await whenMade(() => !covered());
    if (this.gone.signal.aborted) return;
    try {
      const { load } = await PLACES[at % PLACES.length].load();
      if (this.gone.signal.aborted) return;
      const place = await load(this.canvas, this.sharp.small, this.sharp.soft);
      if (this.gone.signal.aborted) return place.dispose();
      this.place = place;
      this.wake();
    } catch {
      // this device cannot draw it: the still picture stays
      this.otherStill();
    }
  }

  private show(on: boolean) {
    if (this.on === on) return;
    this.on = on;
    this.el.toggleAttribute("data-on", on);
    this.el.parentElement?.toggleAttribute("data-painted", on);
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (!this.place || this.gone.signal.aborted || document.hidden || prefersStill()) return;
    // pinched bigger: hold the last picture (lib/flight/hold.ts)
    if (this.on && zoomed()) return;
    // something fills the screen in front of it (the Library's sky): nobody sees it move
    if (this.on && covered()) {
      this.under = true;
      return;
    }
    // the device cannot keep up (lib/flight/strain.ts): it holds its picture, and only follows day and night
    if (this.on && strained()) {
      if (this.day === dayNow()) return;
      this.day = dayNow();
      this.turn = null;
      return this.draw();
    }
    this.raf = requestAnimationFrame(this.frame);
    if (!this.el.isConnected) return;
    const want = dayNow();
    if (!this.on || this.under) {
      this.day = want;
      this.turn = null;
    } else if (want !== (this.turn ? this.turn.to : this.day))
      this.turn = { from: this.day, to: want, at: now };
    const every = this.turn
      ? TURN_FRAME_MS
      : now - this.touched >= IDLE_MS
        ? IDLE_FRAME_MS
        : FRAME_MS;
    if (this.last && now - this.last < every - 2) return;
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    this.time += dt;
    this.under = false;
    if (this.turn) {
      const t = skyTurn(now - this.turn.at);
      this.day = this.turn.from + (this.turn.to - this.turn.from) * t;
      if (t >= 1) this.turn = null;
    }
    const k = 1 - Math.exp(-dt * 2.2);
    this.lean = [
      this.lean[0] + (this.pointer[0] - this.lean[0]) * k,
      this.lean[1] + (this.pointer[1] - this.lean[1]) * k,
    ];
    this.sharp.draw(
      () => this.draw(),
      () => this.place?.finish()
    );
    this.show(true);
  };

  private draw() {
    const [w, h] = this.sharp.target(this.canvas);
    if (this.canvas.width !== w || this.canvas.height !== h) this.place?.size(w, h);
    this.place?.draw({ time: this.time, day: this.day, lean: this.lean });
    for (const fn of watchers) fn(this.canvas);
  }

  dispose() {
    this.gone.abort();
    cancelAnimationFrame(this.raf);
    this.place?.dispose();
    this.place = null;
    this.el.remove();
  }
}

let stage: Stage | null = null;
/** The place of the day the page was opened on. */
let today = placeOf(new Date());

/** Moves the page on to today's place, if its day is over. */
function newDay(): boolean {
  const now = placeOf(new Date());
  if (now === today) return false;
  today = now;
  setPlace(now);
  return true;
}

/** Back in a tab left open overnight: the new day's place, there before the student has looked. */
function returned() {
  if (!document.hidden && newDay()) {
    stage?.dispose();
    stage = null;
    adopt();
  } else stage?.wake();
}
const hosts: HTMLElement[] = [];
/** In a quiz over the portal the place is in front, and what the portal has open under it holds still. */
let inFront = () => {};
const covered = () => behind(hosts.length > 1 ? "front" : "page");
let parkTimer: ReturnType<typeof setTimeout> | null = null;

/** Puts the place in the backdrop mounted last. */
function adopt() {
  const host = hosts.at(-1);
  inFront();
  inFront = hosts.length > 1 ? show(hosts, "front") : () => {};
  if (!host) return;
  if (parkTimer) clearTimeout(parkTimer);
  parkTimer = null;
  if (!stage) {
    newDay();
    stage = new Stage();
  }
  if (stage.el.parentElement !== host) {
    const painted = stage.el.parentElement?.hasAttribute("data-painted") ?? false;
    host.append(stage.el);
    host.toggleAttribute("data-painted", painted || stage.el.hasAttribute("data-on"));
  }
  stage.wake();
}

/**
 * Shows today's place in this backdrop until the returned function is called. With several backdrops on the
 * page (a quiz over the portal) the one mounted last shows it.
 */
export function showPlace(host: HTMLElement): () => void {
  // nowhere to ask about the screen (a test page, a very old browser): the still picture stays
  if (typeof matchMedia !== "function" || stillOnly()) return () => {};
  hosts.push(host);
  adopt();
  return () => {
    const at = hosts.lastIndexOf(host);
    if (at >= 0) hosts.splice(at, 1);
    if (hosts.length) return adopt();
    const s = stage;
    if (!s) return;
    parkTimer = setTimeout(() => {
      parkTimer = null;
      if (hosts.length || stage !== s) return;
      stage = null;
      s.dispose();
    }, PARK_MS);
  };
}
