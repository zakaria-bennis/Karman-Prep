"use client";

// Birds in the dawn sky of the home page's opening: two or three small flocks, far off, crossing the sky
// and gone. They are background and nothing else. They spell nothing and they take no notice of the pointer
// (founder, 2026-11-10). Drawn on one canvas, as dark shapes against the light; the bird and its flight are
// lib/valley/birds.ts. Under reduced motion, or when the painting is held still, those in the sky glide on and
// fade, and one chosen flock glides to its place and hangs there; let go, it flies on from that place. They keep clear of the headline and the
// button (lanes.ts).
import { useEffect, useRef } from "react";
import { crowd, pose, trace, type Bird } from "@/lib/valley/birds";
import { clear, lanes, type Box, type Lane } from "./lanes";

interface Flyer extends Bird {
  /** Its place in the flock, in px behind and beside the middle. */
  behind: number;
  beside: number;
  /** Half its wingspan, in px. */
  half: number;
}

interface FlockOf {
  x: number;
  y: number;
  /** Its own clock, in seconds. */
  t: number;
  /** The way it flies, before its turns: 0 to the right, π to the left. */
  heading: number;
  speed: number;
  climb: number;
  depth: number;
  /** Where it may fly, and how far its birds reach up and down. */
  lane: Lane;
  reach: number;
  /** How far it has come into sight, 0 to 1. */
  seen: number;
  birds: Flyer[];
}

const still = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  !!document.getElementById("ks")?.classList.contains("still-motion");
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => v * v * (3 - 2 * v);

/** Seconds to come to rest, and to fade. */
const SETTLE = 2.4;
const FADE = 1.3;
/** The flock at rest: which one (it is always the same), where in the sky, and how far it glides to get there. */
const REST = { luck: 20, count: 8, y: 0.27, from: 34 };
/** The least of open sky beside the words that the flock at rest hangs in. */
const BESIDE = 420;

/** A flock turns slowly this way and that. How far it has turned after `t` seconds, and how fast it is turning. */
const turned = (t: number) => 0.24 * Math.sin(t * 0.23) + 0.12 * Math.sin(t * 0.41 + 1);
const turning = (t: number) => 0.055 * Math.cos(t * 0.23) + 0.049 * Math.cos(t * 0.41 + 1);

/** Keeps a flock in its lane: the middle, where it is too narrow. */
const within = (y: number, { top, bottom }: Lane, reach: number) =>
  bottom - top < 2 * reach
    ? (top + bottom) / 2
    : Math.min(bottom - reach, Math.max(top + reach, y));

function makeFlock(W: number, ways: Lane[], random = Math.random, count?: number): FlockOf {
  const rnd = (a: number, b: number) => a + random() * (b - a);
  const right = random() < 0.7;
  const depth = rnd(0.55, 1);
  const many = count ?? Math.round(random() < 0.25 ? rnd(2, 3) : rnd(5, 11));
  const half = 13.5 * depth;
  const birds = crowd(many, random).map(([behind, beside, nearer]): Flyer => {
    const own = half * (1 + 0.13 * nearer) * rnd(0.9, 1.1);
    return {
      behind: behind * half * 3.1,
      beside: beside * half * 3.1,
      half: own,
      /* a small bird beats faster */
      rate: 2.55 + (1 - depth) * 1.1 + rnd(-0.2, 0.2),
      seed: random(),
    };
  });
  const lane = ways[random() < 0.7 ? 0 : ways.length - 1];
  /* a narrow lane brings them closer together */
  const wide = Math.max(...birds.map((b) => Math.abs(b.beside)));
  const fit = Math.min(1, Math.max(0.5, ((lane.bottom - lane.top) / 2 - 1.6 * half) / wide));
  for (const b of birds) b.beside *= fit;
  const reach = wide * fit + 1.6 * half;
  const span = Math.max(...birds.map((b) => Math.abs(b.behind))) + 2 * half;
  /* a little toward the eye or away from it, so that both wings are seen */
  const aside = rnd(0.35, 0.7) * (random() < 0.5 ? -1 : 1);
  return {
    x: right ? -span : W + span,
    y: within(rnd(lane.top, lane.bottom), lane, reach),
    t: rnd(0, 60),
    heading: (right ? 0 : Math.PI) + aside,
    speed: rnd(58, 78) * depth,
    climb: rnd(-2, 6) * depth,
    depth,
    lane,
    reach,
    seen: 1,
    birds,
  };
}

/** The flock that hangs in the sky while nothing may move. */
function restingFlock(W: number, H: number, words: Box[]): FlockOf {
  let luck = REST.luck;
  const random = () => (luck = (luck * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9; i++) random();
  const ways = lanes(H, words);
  const right = Math.max(0, ...words.map((w) => w.right));
  const beside = W - right > BESIDE;
  const f = makeFlock(W, beside ? [{ top: 0, bottom: H }] : [ways[0]], random, REST.count);
  return {
    ...f,
    lane: ways[0],
    x: beside ? (right + W) / 2 : W / 2,
    y: beside ? H * REST.y : within(H * REST.y, f.lane, f.reach),
    heading: 0.5,
    t: 31,
    seen: 0,
  };
}

function paint(g: CanvasRenderingContext2D, f: FlockOf, calm: number, slide: number, words: Box[]) {
  if (f.seen <= 0) return;
  const dark = (0.5 + f.depth * 0.36) * ease(f.seen);
  const way = Math.cos(f.heading) > 0 ? 1 : -1;
  for (const b of f.birds) {
    /* those behind follow the turn a moment later */
    const t = f.t - b.behind / f.speed / 2;
    const own = f.t + b.seed * 40;
    const roam = b.half * 0.55;
    const x = f.x - way * (b.behind + slide) + roam * Math.sin(own * 0.37);
    const y = f.y + b.beside + roam * Math.sin(own * 0.52 + 2);
    const shows = clear(x, y, b.half, words);
    if (!shows) continue;
    g.fillStyle = `rgba(29, 26, 34, ${(dark * shows).toFixed(3)})`;
    g.beginPath();
    trace(g, x, y, b.half, pose(b, f.t, calm), {
      heading: f.heading + turned(t),
      climb: 0.06 + 0.07 * Math.sin(own * 0.52 + 3.4),
      bank: 3.6 * turning(t) + 0.1 * Math.sin(own * 0.61),
      below: 0.6,
    });
    g.fill();
  }
}

export default function Flock() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    const g = canvas?.getContext("2d");
    if (!canvas || !host || !g) return;
    let flocks: FlockOf[] = [];
    /** The headline, the button and the line under it, where they stand on the canvas. */
    let words: Box[] = [];
    let W = 0;
    let H = 0;
    let raf = 0;
    let last = 0;
    /** Seconds until the next flock may come. */
    let nextIn = 3;
    let seen = true;
    /** How far everything has come to rest, 0 to 1, and the flock that is then in the sky. */
    let calm = still() ? 1 : 0;
    let rest: FlockOf | null = null;
    /** The picture at rest is on the canvas. */
    let drawn = false;

    const layout = () => {
      const r = host.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = r.width;
      H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawn = false;
      words = [...host.querySelectorAll("h1, .go-row > *, .fine")].map((e) => {
        const b = e.getBoundingClientRect();
        return {
          left: b.left - r.left,
          top: b.top - r.top,
          right: b.right - r.left,
          bottom: b.bottom - r.top,
        };
      });
      const ways = lanes(H, words);
      for (const f of flocks) f.lane = ways[0];
      if (rest) rest = { ...restingFlock(W, H, words), seen: rest.seen };
      else if (calm === 1) rest = { ...restingFlock(W, H, words), seen: 1 };
      /* one flock is already on its way across when the page opens */ else if (!flocks.length)
        flocks = [{ ...makeFlock(W, [ways[0]]), x: W * (0.55 + 0.25 * Math.random()) }];
    };

    const draw = () => {
      g.clearRect(0, 0, W, H);
      for (const f of flocks) paint(g, f, ease(calm), 0, words);
      if (rest) paint(g, rest, 0.72, REST.from * (1 - rest.seen) ** 2, words);
    };

    const fly = (dt: number) => {
      const pace = 1 - ease(calm) * 0.75;
      for (const f of flocks) {
        const way = f.heading + turned(f.t);
        f.t += dt;
        f.x += f.speed * Math.cos(way) * pace * dt;
        f.y -= (f.climb + 3 * Math.sin(f.t * 0.3)) * pace * dt;
        f.y += (within(f.y, f.lane, f.reach) - f.y) * Math.min(1, dt * 0.8);
      }
      flocks = flocks.filter((f) => f.x > -500 && f.x < W + 500 && f.y > -80);
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!seen || document.hidden) return;
      const hold = still();
      if (hold && calm === 1 && drawn) return;
      calm = clamp(calm + (hold ? dt : -dt) / SETTLE);
      if (hold) {
        rest ??= restingFlock(W, H, words);
        /* those in the sky are gone as the chosen one comes into sight */
        for (const f of flocks) if (calm > 0.3) f.seen = clamp(f.seen - dt / FADE);
        if (calm > 0.45) rest.seen = clamp(rest.seen + dt / FADE);
      } else {
        if (rest) flocks.push({ ...rest, x: rest.x - REST.from * (1 - rest.seen) ** 2 });
        rest = null;
        for (const f of flocks) f.seen = clamp(f.seen + dt / FADE);
        nextIn -= dt;
        if (flocks.length < 3 && nextIn < 0) {
          flocks.push(makeFlock(W, lanes(H, words)));
          nextIn = 5 + 6 * Math.random();
        }
      }
      fly(dt);
      if (hold && calm === 1 && rest?.seen === 1) {
        flocks = [];
        drawn = true;
      } else drawn = false;
      draw();
    };

    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    io.observe(canvas);
    const ro = new ResizeObserver(layout);
    ro.observe(host);
    /* the words grow and shrink with their letters */
    for (const e of host.querySelectorAll("h1")) ro.observe(e);
    layout();
    last = performance.now();
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  return <canvas ref={ref} className="flock" aria-hidden="true" />;
}
