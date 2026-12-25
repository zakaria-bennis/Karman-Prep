"use client";
// The light's way from the bulb to the hint: a thread, plucked by the pull of the cord, that runs up from the
// bulb, touches the hint's edge, and is drawn in after it. Both ends are looked up on every frame, since the
// page may still be moving under it.
import { useEffect, useRef } from "react";
import styles from "./light.module.css";

/** Where the light touched the card, in the card's own measure. */
export type Touch = { x: number; y: number };
type Props = { run: number; card(): HTMLElement | null; onArrive(touch: Touch): void };

const POINTS = 36;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
const out = (p: number) => 1 - (1 - clamp(p, 0, 1)) ** 2.2;
const inOut = (p: number) => {
  const q = clamp(p, 0, 1);
  return q * q * (3 - 2 * q);
};

function ends(card: HTMLElement) {
  const bulb = document.querySelector("[data-pull-bulb]")!.getBoundingClientRect();
  const bar = document.querySelector('[data-quiz-bar="bottom"]')!.getBoundingClientRect();
  const box = card.getBoundingClientRect();
  const from = { x: bulb.left + bulb.width / 2, y: bulb.top + bulb.height * 0.11 };
  const to = {
    x: clamp(from.x, box.left + 44, box.right - 44),
    // a hint still coming up from under the bar is met at the bar's edge
    y: Math.min(box.bottom, bar.top - 3),
  };
  return { from, to, touch: { x: to.x - box.left, y: clamp(to.y - box.top, 0, box.height) } };
}

export function Thread({ run, card, onArrive }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const calls = useRef({ card, onArrive });
  useEffect(() => {
    calls.current = { card, onArrive };
  });
  useEffect(() => {
    if (!run) return;
    const paths = [...(svg.current?.querySelectorAll("path") ?? [])];
    const tip = svg.current?.querySelector("circle");
    // the bulb is seen to light first
    const began = performance.now() + 50;
    let [frame, there] = [0, false];
    const arrive = () => {
      const at = calls.current.card();
      if (there || !at) return;
      there = true;
      calls.current.onArrive(ends(at).touch);
    };
    const draw = (now: number) => {
      const at = calls.current.card();
      if (!at) return;
      const { from, to } = ends(at);
      const reach = Math.hypot(to.x - from.x, to.y - from.y);
      const flight = clamp(230 + reach * 0.9, 260, 420);
      const t = Math.max(0, now - began);
      const [head, tail] = [out(t / flight), inOut((t - flight * 0.75) / (flight * 1.05))];
      const lift = Math.max(14, Math.abs(from.y - to.y) * 0.55);
      const sway = Math.min(9, reach * 0.09) * Math.exp(-t / 300);
      const spot = (s: number) => {
        const r = 1 - s;
        const x = from.x * (r ** 3 + 3 * r * r * s) + to.x * (3 * r * s * s + s ** 3);
        const y =
          r ** 3 * from.y +
          3 * r * r * s * (from.y - lift) +
          3 * r * s * s * (to.y + lift) +
          s ** 3 * to.y;
        return [x + Math.sin(s * 9 - t * 0.026) * Math.sin(Math.PI * s) * sway, y] as const;
      };
      let d = "";
      for (let i = 0; i <= POINTS; i++) {
        const [x, y] = spot(tail + ((head - tail) * i) / POINTS);
        d += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      paths.forEach((p) => p.setAttribute("d", d));
      const [hx, hy] = spot(head);
      tip?.setAttribute("transform", `translate(${hx} ${hy})`);
      if (svg.current) svg.current.style.opacity = tail >= 1 || !t ? "0" : "1";
      if (t >= flight * 0.7) arrive();
      if (tail < 1) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    // a page that is not drawing (a hidden tab) still gets its hint
    const late = setTimeout(arrive, 900);
    const drawing = svg.current;
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(late);
      if (drawing) drawing.style.opacity = "0";
    };
  }, [run]);
  return (
    <svg ref={svg} className={styles.thread} aria-hidden="true">
      <path className={styles.soft} />
      <path className={styles.core} />
      <circle r="2.6" />
    </svg>
  );
}
