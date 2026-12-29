/*
 * The globe on /sat-prep (founder, 2026-12-27: "a black-and-white and grayscale holographic globe that can be rotated,
 * and the countries that I work in and the states that I work in are highlighted"). It drifts round slowly by itself,
 * quicker over the oceans. The visitor turns it by hand or with the arrow keys, and it runs on a little when let go.
 * Pointing at a place, on the ball or in the list beside it, brings that place round and nearer; choosing one with a page
 * flies down to it until it fills the screen, and the page opens.
 *
 * What it looks like is in shader.ts, its lines in lines.ts, the places in land.ts. It draws only while it is on the
 * screen. While the eye flies down the canvas covers the window, and the valley behind the page holds still
 * (lib/flight/hold.ts). With reduced motion nothing moves but what the visitor moves.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  Color,
  CustomBlending,
  DoubleSide,
  GLSL3,
  LinearSRGBColorSpace,
  Matrix3,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  RawShaderMaterial,
  Scene,
  Vector2,
  type WebGLRenderer,
} from "three";
import { show, zoomed } from "@/lib/flight/hold";
import { Sharpness } from "@/lib/flight/sharpness";
import { makeRenderer, picture, texture } from "@/lib/places/kit";
import { skyTurn } from "@/lib/themes/sky-turn";
import { pace, PLACE, placeIn, round, SLUGS, type Slug, type Spot } from "./land";
import { lineShapes, placeShapes } from "./lines";
import { BALL_FRAG, BALL_VERT, LINE_FRAG, LINE_VERT, PLACE_FRAG, PLACE_VERT } from "./shader";

/** The eye's place when nothing is chosen, and when a place is pointed at, in the ball's own radius. */
const AWAY = 4.6;
const CLOSER = 3.75;
/** How much of its place's half the ball fills from there. The canvas reaches past that place on every side
 *  (HoloGlobe.module.css), so the ball has room for its light, and to come closer. */
const FILLS = 0.86 / 1.36;
const FOCUS = Math.tan(Math.asin(1 / AWAY));
/** Where it stands first: Africa and South Asia. */
const FIRST: Spot = [54, 17];
/** The latitude it comes back to as it drifts. */
const LEVEL = 20;
const DIVE_MS = 1250;
/** The hand's push dies away, and the globe goes on drifting, about this long after it is let go. */
const REST_MS = 1800;
/** The band of light: how long it takes to climb, and how often it does. */
const SCAN_S = 4.2;
const EVERY_S = 8;
/** Engraved lines stand about this many of the page's pixels apart, near and far. */
const LINE_GAP = 4.6;
/** How far an arrow key turns it, in degrees a second and, with reduced motion, in one step. */
const PUSH = 62;
const NUDGE = 12;
const RAD = Math.PI / 180;

export interface GlobeOptions {
  night: () => boolean;
  /** Reduced motion: it moves only as the visitor moves it. */
  calm: () => boolean;
  /** The site's button color now, as CSS writes it. */
  go: () => string;
  /** The first picture is up. */
  onReady: () => void;
  /** The graphics card took the canvas back (false), or gave it back (true). */
  onUp: (up: boolean) => void;
  /** A place on the ball is pointed at, or none. */
  onPoint: (slug: Slug | null) => void;
  /** A place on the ball is pressed. */
  onChoose: (slug: Slug) => void;
  /** Where the place being looked at stands, for its name: in the page's pixels, from the canvas's corner. */
  onName: (at: { x: number; y: number; seen: number } | null) => void;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export class Globe {
  private renderer: WebGLRenderer | null = null;
  private scene = new Scene();
  private camera = new Camera();
  private stop = new AbortController();
  private sharp = new Sharpness();
  private raf = 0;
  private last = 0;
  private time = 0;
  private up = false;
  private lost = false;
  private seen = true;
  private lon: number = FIRST[0];
  private lat: number = FIRST[1];
  private dist = AWAY;
  private speed = { lon: 0, lat: 0, dist: 0 };
  private day = 1;
  private turning: { from: number; to: number; at: number } | null = null;
  private wanted: Slug | null = null;
  private held = false;
  private touched = -Infinity;
  /** How far down the flight is, from 0 to 1. */
  private fallen = 0;
  private glow = SLUGS.map(() => 0);
  private dive: {
    at: number;
    from: [number, number, number];
    box: DOMRect;
    to: Slug;
    done: () => void;
  } | null = null;
  private leave = () => {};
  private uniforms = {
    uSize: { value: new Vector2() },
    uCenter: { value: new Vector2() },
    uFocal: { value: 1 },
    uDist: { value: AWAY },
    uTurn: { value: new Matrix3() },
    uScale: { value: 1 },
    uDay: { value: 1 },
    uScan: { value: -9 },
    uGap: { value: new Vector2(1, 0) },
    uTime: { value: 0 },
    uGo: { value: new Color() },
    uGlow: { value: this.glow },
    uFallen: { value: 0 },
    uPicked: { value: 0 },
    uRelief: { value: null as ReturnType<typeof texture> | null },
  };

  constructor(
    private canvas: HTMLCanvasElement,
    private o: GlobeOptions
  ) {}

  /** False where this browser or device cannot draw it: the picture of it stays. */
  async start(): Promise<boolean> {
    const { signal } = this.stop;
    const { small, soft } = this.sharp;
    try {
      const [relief, lines] = await Promise.all([
        picture("/globe/relief.webp"),
        fetch("/globe/lines.bin").then((r) => {
          if (!r.ok) throw new Error(`globe: lines.bin ${r.status}`);
          return r.arrayBuffer();
        }),
      ]);
      if (signal.aborted) return false;
      this.renderer = makeRenderer(this.canvas, small, soft, true, false);
      this.uniforms.uRelief.value = texture(relief, true);
      this.build(new Int16Array(lines));
    } catch {
      this.dispose();
      return false;
    }
    this.day = this.o.night() ? 0 : 1;
    this.listen(signal);
    this.wake();
    /* for the picture scripts: one exact moment, as a file */
    (window as unknown as { __globe?: unknown }).__globe = (lon = FIRST[0]) => {
      Object.assign(this, { lon, lat: FIRST[1], dist: AWAY, time: SCAN_S * 0.62 });
      this.draw();
      return this.canvas.toDataURL("image/webp", 0.9);
    };
    return true;
  }

  /** The ball, then the lines, then the lit places over them. */
  private build(file: Int16Array) {
    const window = new BufferGeometry();
    window.setAttribute(
      "position",
      new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
    );
    const layers = [
      [window, BALL_VERT, BALL_FRAG],
      [placeShapes(), PLACE_VERT, PLACE_FRAG],
      [lineShapes(file), LINE_VERT, LINE_FRAG],
    ] as const;
    layers.forEach(([geometry, vertexShader, fragmentShader], i) => {
      const mesh = new Mesh(
        geometry,
        new RawShaderMaterial({
          uniforms: this.uniforms,
          vertexShader,
          fragmentShader,
          glslVersion: GLSL3,
          side: DoubleSide,
          depthTest: false,
          depthWrite: false,
          transparent: true,
          /* the colors are already multiplied by how solid they are, as the page expects */
          premultipliedAlpha: true,
          blending: CustomBlending,
          blendSrc: OneFactor,
          blendDst: OneMinusSrcAlphaFactor,
        })
      );
      mesh.frustumCulled = false;
      mesh.renderOrder = i;
      this.scene.add(mesh);
    });
  }

  /** Turn it by the keyboard: so many steps east and north. */
  push(east: number, north: number) {
    if (this.dive) return;
    this.wanted = null;
    if (this.o.calm()) {
      this.lon += east * NUDGE;
      this.lat = clamp(this.lat + north * NUDGE, -50, 62);
    } else {
      this.speed.lon = east * PUSH;
      this.speed.lat = north * PUSH * 0.7;
    }
    this.touched = performance.now();
    this.wake();
  }

  /** Look at this place, or at none. */
  look(slug: Slug | null) {
    if (this.dive) return;
    this.wanted = slug;
    if (!slug) this.touched = performance.now();
    this.wake();
  }

  /** Fly down to it. `done` is called as it fills the screen. */
  enter(slug: Slug, done: () => void) {
    if (this.dive || !this.up || this.lost || this.o.calm()) return done();
    this.wanted = slug;
    this.dive = {
      at: performance.now(),
      from: [this.lon, this.lat, this.dist],
      box: this.canvas.getBoundingClientRect(),
      to: slug,
      done,
    };
    this.canvas.toggleAttribute("data-dive", true);
    this.leave = show(this, "small");
    this.wake();
  }

  /** Back to the start (the visitor came back to this page). */
  home() {
    this.leave();
    this.leave = () => {};
    this.dive = null;
    this.wanted = null;
    this.canvas.removeAttribute("data-dive");
    this.dist = AWAY;
    this.speed = { lon: 0, lat: 0, dist: 0 };
    this.wake();
  }

  wake() {
    if (!this.raf && this.renderer) this.raf = requestAnimationFrame(this.frame);
  }

  dispose() {
    this.stop.abort();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.leave();
    this.uniforms.uRelief.value?.dispose();
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      (o.material as RawShaderMaterial).dispose();
    });
    this.renderer?.dispose();
    this.renderer = null;
  }

  private listen(signal: AbortSignal) {
    const el = this.canvas;
    const opt = { signal, passive: true } as const;
    const seen = new IntersectionObserver(([e]) => {
      this.seen = e.isIntersecting;
      this.wake();
    });
    seen.observe(el);
    signal.addEventListener("abort", () => seen.disconnect());
    document.addEventListener("visibilitychange", () => this.wake(), opt);
    addEventListener("resize", () => this.wake(), opt);
    el.addEventListener(
      "webglcontextlost",
      () => {
        this.lost = true;
        this.o.onUp(false);
      },
      { signal }
    );
    el.addEventListener(
      "webglcontextrestored",
      () => {
        this.lost = false;
        this.o.onUp(true);
        this.wake();
      },
      { signal }
    );

    let from: { x: number; y: number; far: number; at: number } | null = null;
    /* what the ball itself chose: leaving the ball lets go of that, never of a name in the list, whose own word may
       come a moment earlier */
    let mine: Slug | null = null;
    const point = (slug: Slug | null) => {
      mine = slug;
      if (slug === this.wanted) return;
      this.look(slug);
      this.o.onPoint(slug);
    };
    el.addEventListener(
      "pointerdown",
      (e) => {
        if (e.button || this.dive) return;
        from = { x: e.clientX, y: e.clientY, far: 0, at: e.timeStamp };
        this.held = true;
        this.speed.lon = this.speed.lat = 0;
        el.setPointerCapture(e.pointerId);
      },
      opt
    );
    el.addEventListener(
      "pointermove",
      (e) => {
        if (this.dive) return;
        if (!from) {
          if (e.pointerType === "mouse") {
            const slug = this.under(e, 1);
            el.toggleAttribute("data-on", Boolean(slug));
            point(slug);
          }
          return;
        }
        const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
        from.far += Math.hypot(dx, dy);
        if (from.far < 6) return;
        if (this.wanted) point(null);
        el.toggleAttribute("data-held", true);
        /* the ground stays under the hand: a radius of the ball is about a radian */
        const k = (this.dist - 1) / (this.focal() * RAD);
        const dt = Math.max(0.008, (e.timeStamp - from.at) / 1000);
        const [a, b] = [-dx * k, e.pointerType === "mouse" ? dy * k : 0];
        this.lon += a;
        this.lat = clamp(this.lat + b, -50, 62);
        this.speed.lon = this.speed.lon * 0.6 + (a / dt) * 0.4;
        this.speed.lat = this.speed.lat * 0.6 + (b / dt) * 0.4;
        Object.assign(from, { x: e.clientX, y: e.clientY, at: e.timeStamp });
        this.wake();
      },
      opt
    );
    const up = (e: PointerEvent) => {
      if (!from) return;
      const pressed = e.type === "pointerup" && from.far < 6;
      if (e.timeStamp - from.at > 90) this.speed.lon = this.speed.lat = 0;
      from = null;
      this.held = false;
      this.touched = performance.now();
      el.removeAttribute("data-held");
      /* the ball turns the place pointed at to the middle, out from under a mouse that rests: a press opens the place
         it still names */
      const mouse = e.pointerType === "mouse";
      const slug = pressed && ((mouse && mine) || this.under(e, mouse ? 1 : 3));
      if (slug) this.o.onChoose(slug);
      this.wake();
    };
    el.addEventListener("pointerup", up, opt);
    el.addEventListener("pointercancel", up, opt);
    el.addEventListener(
      "pointerleave",
      () => {
        if (from) return;
        el.removeAttribute("data-on");
        if (mine && mine === this.wanted) point(null);
      },
      opt
    );
  }

  /** The place under the pointer. */
  private under(e: PointerEvent, reach: number): Slug | null {
    const box = this.canvas.getBoundingClientRect();
    const f = this.focal();
    const x = (e.clientX - box.left - box.width / 2) / f;
    const y = -(e.clientY - box.top - box.height / 2) / f;
    const l = Math.hypot(x, y, 1);
    const [dx, dy, dz] = [x / l, y / l, -1 / l];
    const b = this.dist * dz;
    const h = b * b - this.dist * this.dist + 1;
    if (h < 0) return null;
    const t = -b - Math.sqrt(h);
    const [vx, vy, vz] = [dx * t, dy * t, this.dist + dz * t];
    const p = this.lat * RAD;
    const ey = vy * Math.cos(p) + vz * Math.sin(p);
    const ez = vz * Math.cos(p) - vy * Math.sin(p);
    const lon = round(0, Math.atan2(vx, ez) / RAD + this.lon);
    return placeIn([lon, Math.asin(clamp(ey, -1, 1)) / RAD], reach);
  }

  /** How many of the page's pixels one unit of the eye's view takes. It stays as the canvas grows for the flight. */
  private focal() {
    const w = this.dive ? this.dive.box.width : this.canvas.clientWidth;
    return ((w / 2) * FILLS) / FOCUS;
  }

  private spring(dt: number, lon: number, lat: number, dist: number, pull: number) {
    const s = this.speed;
    const drag = 2 * Math.sqrt(pull);
    s.lon += (round(this.lon, lon) * pull - s.lon * drag) * dt;
    s.lat += ((lat - this.lat) * pull - s.lat * drag) * dt;
    s.dist += ((dist - this.dist) * pull - s.dist * drag) * dt;
    this.lon += s.lon * dt;
    this.lat += s.lat * dt;
    this.dist += s.dist * dt;
  }

  private move(now: number, dt: number) {
    const { dive, wanted, speed } = this;
    if (dive) {
      const t = clamp((now - dive.at) / DIVE_MS, 0, 1);
      const [lon, lat, dist] = dive.from;
      const { middle, size } = PLACE[dive.to];
      const end = clamp(
        1 + (size * RAD * this.focal()) / (0.95 * Math.min(innerWidth, innerHeight)),
        1.08,
        1.7
      );
      /* it turns first, then falls */
      const a = ease(clamp(t / 0.72, 0, 1));
      const b = ease(clamp((t - 0.12) / 0.88, 0, 1));
      this.lon = lon + round(lon, middle[0]) * a;
      this.lat = lat + (middle[1] - lat) * a;
      this.dist = 1 + (dist - 1) * ((end - 1) / (dist - 1)) ** b;
      this.fallen = b;
      if (t >= 0.86) {
        const { done } = dive;
        dive.done = () => {};
        done();
      }
    } else {
      this.fallen = 0;
      if (this.o.calm()) {
        if (wanted) [this.lon, this.lat] = PLACE[wanted].middle;
        this.dist = wanted ? CLOSER : AWAY;
        this.speed = { lon: 0, lat: 0, dist: 0 };
      } else if (this.held) {
        /* the hand alone turns it; its speed is kept for when it lets go */
        speed.dist += ((AWAY - this.dist) * 16 - speed.dist * 8) * dt;
        this.dist += speed.dist * dt;
      } else if (wanted) this.spring(dt, ...PLACE[wanted].middle, CLOSER, 26);
      else {
        const since = clamp((now - this.touched) / REST_MS, 0, 1);
        const go = -pace(this.lon) * since;
        const k = 1 - Math.exp(-dt * 1.7);
        speed.lon += (go - speed.lon) * k;
        speed.lat += ((LEVEL - this.lat) * 0.5 * since - speed.lat) * k;
        speed.dist += ((AWAY - this.dist) * 16 - speed.dist * 8) * dt;
        this.lon += speed.lon * dt;
        this.lat = clamp(this.lat + speed.lat * dt, -50, 62);
        this.dist += speed.dist * dt;
      }
    }
    this.lon = round(0, this.lon);
    const k = this.o.calm() ? 1 : 1 - Math.exp(-dt * 9);
    SLUGS.forEach((s, i) => (this.glow[i] += (Number(s === wanted) - this.glow[i]) * k));
    const to = this.o.night() ? 0 : 1;
    if (this.turning?.to !== to && (this.turning || this.day !== to))
      this.turning = { from: this.day, to, at: now };
    if (this.turning) {
      const t = skyTurn(now - this.turning.at);
      this.day = this.turning.from + (to - this.turning.from) * t;
      if (t === 1) this.turning = null;
    }
  }

  private draw() {
    const { renderer, uniforms: u, canvas } = this;
    if (!renderer || this.lost || !canvas.clientWidth) return;
    const [w, h] = this.sharp.target(canvas);
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    const k = w / canvas.clientWidth;
    /* on the way down the middle of the ball goes from its place on the page to the middle of the window */
    let [x, y] = [canvas.clientWidth / 2, canvas.clientHeight / 2];
    if (this.dive) {
      const { box } = this.dive;
      const go = this.fallen;
      x += (box.left + box.width / 2 - x) * (1 - go);
      y += (box.top + box.height / 2 - y) * (1 - go);
    }
    u.uCenter.value.set(x * k, h - y * k);
    u.uSize.value.set(w, h);
    u.uScale.value = k;
    u.uFallen.value = this.fallen;
    u.uPicked.value = Math.max(...this.glow);
    u.uGo.value.setStyle(this.o.go(), LinearSRGBColorSpace);
    /* the engraving stays as fine to the eye as the ball comes nearer: every other line fades in */
    const level = Math.log2((LINE_GAP * (this.dist - 1)) / (this.focal() * RAD));
    u.uGap.value.set(2 ** Math.floor(level), level - Math.floor(level));
    u.uScan.value = this.o.calm() ? -9 : ((this.time % EVERY_S) / SCAN_S) * 2.9 - 1.25;
    u.uFocal.value = this.focal() * k;
    u.uDist.value = this.dist;
    u.uTime.value = this.time;
    u.uDay.value = this.day;
    const [sl, cl] = [Math.sin(this.lon * RAD), Math.cos(this.lon * RAD)];
    const [sp, cp] = [Math.sin(this.lat * RAD), Math.cos(this.lat * RAD)];
    u.uTurn.value.set(cl, -sl * sp, sl * cp, 0, cp, sp, -sl, -cl * sp, cl * cp);
    renderer.render(this.scene, this.camera);
    this.name(x, y);
  }

  /** Where the name of the place in front stands: over its northern edge. */
  private name(x: number, y: number) {
    const slug = this.wanted;
    if (!slug || this.dive) return this.o.onName(null);
    const { middle, north } = PLACE[slug];
    const [a, b, p] = [(middle[0] - this.lon) * RAD, (north + 0.6) * RAD, this.lat * RAD];
    const [ex, ey, ez] = [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)];
    const vy = ey * Math.cos(p) - ez * Math.sin(p);
    const vz = ez * Math.cos(p) + ey * Math.sin(p);
    const f = this.focal() / (this.dist - vz);
    this.o.onName({ x: x + ex * f, y: y - vy * f, seen: clamp((vz - 0.55) / 0.25, 0, 1) });
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (!this.renderer || this.lost || document.hidden || !(this.seen || this.dive)) {
      this.last = 0;
      return;
    }
    /* with reduced motion it draws only when something has changed, and while day turns to night */
    if (!this.o.calm() || this.turning || !this.up) this.raf = requestAnimationFrame(this.frame);
    /* pinched bigger: it keeps its last picture (hold.ts) */
    if (this.up && zoomed() && !this.dive) return;
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
    this.last = now;
    this.time += dt;
    this.move(now, dt);
    this.sharp.draw(
      () => this.draw(),
      () => this.renderer?.getContext().finish()
    );
    if (!this.up) {
      this.up = true;
      this.o.onReady();
    }
  };
}
