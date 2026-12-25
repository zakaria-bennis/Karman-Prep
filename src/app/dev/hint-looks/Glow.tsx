"use client";
// The bulb's light. It fills the part of the screen round the lamp for a moment; then the hint draws it in,
// the nearest light first, until none is left outside. The hint is looked up on every frame, since the page
// may still be scrolling under it.
import { useEffect, useRef } from "react";
import { lamplight, POOLS, type Lamplight, type Pool } from "./lamplight";
import styles from "./light.module.css";

/** Where the light went in, in the card's own measure. */
export type Touch = { x: number; y: number };
type Props = { run: number; card(): HTMLElement | null; onArrive(touch: Touch): void };

/** ms: how long the light takes to spread, when the hint starts to draw it in, and how long that takes. */
const OUT = 260;
const PULL = 370;
const SPREAD = 330;
const TRAVEL = 460;

const NIGHT = { deep: [1, 0.69, 0.16], warm: [1, 0.87, 0.46], most: 0.6 };
const DAY = { deep: [1, 0.79, 0.4], warm: [1, 0.83, 0.42], most: 0.62 };

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
const part = (t: number, from: number, long: number) => clamp((t - from) / long, 0, 1);
const smooth = (p: number) => p * p * (3 - 2 * p);
const easeOut = (p: number) => 1 - (1 - p) ** 3;

function places(card: HTMLElement) {
  const bulb = document.querySelector("[data-pull-bulb]")!.getBoundingClientRect();
  const bar = document.querySelector('[data-quiz-bar="bottom"]')!.getBoundingClientRect();
  const box = card.getBoundingClientRect();
  const lamp = { x: bulb.left + bulb.width / 2, y: bulb.top + bulb.height * 0.3 };
  // a hint still coming up from under the bar is met at the bar's edge
  const foot = Math.min(box.bottom, bar.top - 2);
  const mouth = clamp(lamp.x, box.left + 60, box.right - 60);
  return { lamp, box, foot, mouth };
}

/** The pools of light round the lamp, spread evenly (the golden angle), wider and fainter outward. */
const AROUND = Array.from({ length: POOLS - 1 }, (_, i) => {
  const far = ((i + 0.5) / (POOLS - 1)) ** 0.75;
  const [x, y] = [Math.cos(i * 2.39996) * far, Math.sin(i * 2.39996) * far];
  // most of what falls below the lamp is off the screen
  return { x, y: y > 0 ? y * 0.3 : y, size: 0.26 + 0.3 * far, strong: 0.13 * (1 - far * 0.72) };
});

export function Glow({ run, card, onArrive }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const lamp = useRef<Lamplight | null>(null);
  const calls = useRef({ card, onArrive });
  useEffect(() => {
    calls.current = { card, onArrive };
  });
  useEffect(() => {
    if (!canvas.current) return;
    const night = () => document.documentElement.dataset.kpMode !== "light";
    lamp.current = lamplight(canvas.current, () => (night() ? NIGHT : DAY));
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!run || !c) return;
    let there = false;
    const arrive = () => {
      const at = calls.current.card();
      if (there || !at) return;
      there = true;
      const { box, foot, mouth } = places(at);
      calls.current.onArrive({ x: mouth - box.left, y: clamp(foot - box.top, 0, box.height) });
    };
    const light = lamp.current;
    if (!light) return arrive();
    light.size(innerWidth, innerHeight);
    // a strong bulb, but a small one: about four of the button's own heights
    const reach = clamp(innerWidth * 0.13, 105, 175);
    const began = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const at = calls.current.card();
      if (!at) return;
      const t = Math.max(0, now - began);
      const { lamp: from, box, foot, mouth } = places(at);
      const out = easeOut(part(t, 0, OUT));
      const deep = Math.min(box.height * 0.5, 46);
      const off = Math.hypot(from.x - mouth, from.y - foot);
      const [first, last] = [Math.max(0, off - reach), off + reach * 0.8];
      const pools = AROUND.map((p): Pool => {
        const [x, y] = [from.x + p.x * reach * out, from.y + p.y * reach * out];
        const size = p.size * reach * (0.35 + 0.65 * out);
        // what is nearest the hint is taken first, and gathers speed as it goes
        const near = part(Math.hypot(x - mouth, y - foot), first, last - first);
        const go = part(t, PULL + SPREAD * near, TRAVEL);
        const s = go ** 1.7;
        // in at the mouth, then out along the glass
        const tx = clamp(mouth + p.x * box.width * 0.75, box.left + 40, box.right - 40);
        const r = 1 - s;
        return [
          r * r * x + 2 * r * s * mouth + s * s * tx,
          r * r * y + 2 * r * s * (foot + 6) + s * s * (foot - deep),
          size + (Math.min(size, 34) - size) * smooth(s),
          p.strong * Math.min(1, t / 70) * (1 + 0.15 * s) * (1 - smooth(part(go, 0.72, 0.28))),
        ];
      });
      // the wire itself: a flare as it comes on, then a steady glow until its light has been taken
      const flare = part(t, 0, 60) * (2.6 - 1.5 * smooth(part(t, 60, 260)));
      pools.push([from.x, from.y, 20 + 14 * out, flare * (1 - smooth(part(t, PULL + 260, 480)))]);
      light.draw(pools);
      if (t >= PULL + TRAVEL * 0.62) arrive();
      if (t < PULL + SPREAD + TRAVEL + 30) frame = requestAnimationFrame(draw);
      else delete c.dataset.on;
    };
    c.dataset.on = "";
    frame = requestAnimationFrame(draw);
    // a page that is not drawing (a hidden tab) still gets its hint
    const late = setTimeout(arrive, 1100);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(late);
      delete c.dataset.on;
    };
  }, [run]);
  return <canvas ref={canvas} className={styles.glow} aria-hidden="true" />;
}
