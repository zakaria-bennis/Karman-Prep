"use client";

// The right side of the first page: a tangle of yarn that comes undone by itself and writes what a student says when it
// clicks. One thread, from the tangle to the last letter. It gives way under the pointer and springs back. Under reduced
// motion the words simply stand there.
import { useEffect, useRef } from "react";
import { SAID } from "./yarn-words";
import s from "./open.module.css";

const TAU = Math.PI * 2;
const ROUGH = 150; // points on the thread, and as many again for its bits
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const soft = (v: number) => v * v * (3 - 2 * v);
/** Arrives a touch too far and comes back, as a pulled thread does. */
const spring = (v: number) => 1 - Math.exp(-6.2 * v) * Math.cos(7.4 * v) * (1 - v);

const HANG = 1.5; // the tangle, before it starts
const PULL = 2.9; // from the first loop to the last letter
const READ = 4.6;
const WIND = 1.5; // and back into the tangle
const ROUND = HANG + PULL + READ + WIND;

interface Piece {
  x: Float32Array;
  y: Float32Array;
  /** Where each point lies in the tangle: three loops' angles and a depth. */
  from: number;
  to: number;
}

/** Even points along a list of x, y pairs. */
function along(list: readonly number[], n: number): Piece {
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  const last = list.length / 2 - 1;
  for (let i = 0; i < n; i++) {
    const at = (i / (n - 1)) * last;
    const a = Math.min(last - 1, Math.floor(at));
    const k = at - a;
    x[i] = list[a * 2] * (1 - k) + list[a * 2 + 2] * k;
    y[i] = list[a * 2 + 1] * (1 - k) + list[a * 2 + 3] * k;
  }
  return { x, y, from: 0, to: 1 };
}

export default function Yarn() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    const c = el.getContext("2d");
    if (!c) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const words = SAID.map((w) => ({
      w: w.w * 1000,
      h: w.h * 1000,
      pieces: [
        along(w.thread, Math.max(ROUGH, Math.round(w.thread.length / 2.4))),
        ...w.bits.map((b, i) => ({
          ...along(b, 14),
          from: 0.9 + i * 0.012,
          to: 0.93 + i * 0.012,
        })),
      ],
    }));
    const widest = Math.max(...words.map((w) => w.w));
    const tallest = Math.max(...words.map((w) => w.h));
    let raf = 0;
    let began = 0;
    let [wide, high, dpr] = [0, 0, 1];
    const hand = { x: -1e4, y: -1e4, push: 0 };
    // how far each point is pushed aside, and how fast it is coming back
    const aside = new Float32Array(4 * 2400);
    let was = 0;

    /** One strand: its shadow, its body, and the twist of its plies. `deep` is how far back each point lies. */
    const strand = (p: number[][], thick: number) => {
      const trace = () => {
        c.beginPath();
        c.moveTo(p[0][0], p[0][1]);
        for (let i = 1; i < p.length - 1; i++)
          c.quadraticCurveTo(
            p[i][0],
            p[i][1],
            (p[i][0] + p[i + 1][0]) / 2,
            (p[i][1] + p[i + 1][1]) / 2
          );
        const e = p[p.length - 1];
        c.lineTo(e[0], e[1]);
      };
      c.lineCap = c.lineJoin = "round";
      trace();
      c.strokeStyle = "#9c4337";
      c.lineWidth = thick;
      c.stroke();
      trace();
      c.strokeStyle = "#f08a6c";
      c.lineWidth = thick * 0.8;
      c.stroke();
      // the plies: short slanting strokes across the strand, evenly along it
      c.beginPath();
      let left = 0;
      const gap = thick * 0.62;
      for (let i = 1; i < p.length; i++) {
        const [ax, ay] = p[i - 1];
        const dx = p[i][0] - ax;
        const dy = p[i][1] - ay;
        const long = Math.hypot(dx, dy);
        if (long < 0.01) continue;
        const [ux, uy] = [dx / long, dy / long];
        for (; left < long; left += gap) {
          const [mx, my] = [ax + ux * left, ay + uy * left];
          const [a, b] = [thick * 0.26, thick * 0.3];
          c.moveTo(mx - ux * a - uy * b, my - uy * a + ux * b);
          c.quadraticCurveTo(mx, my, mx + ux * a + uy * b, my + uy * a - ux * b);
        }
        left -= long;
      }
      c.strokeStyle = "#ffc3a4";
      c.lineWidth = thick * 0.17;
      c.stroke();
    };

    const draw = (now: number) => {
      if (!began) began = now;
      const t = calm.matches ? HANG + PULL + 1 : (now - began) / 1000;
      const dt = Math.min(0.05, Math.max(0.001, (now - was) / 1000));
      was = now;
      const word = words[Math.floor(t / ROUND) % words.length];
      const q = t % ROUND;
      const scale = Math.min((wide * 0.97) / widest, (high * 0.97) / tallest);
      const left = (wide - word.w * scale) / 2;
      const top = (high - word.h * scale) / 2;
      const thick = Math.max(6.5, 78 * scale);
      const ball = Math.min(wide, high) * 0.3;
      const [bx, by] = [wide / 2, high / 2];
      const turn = t * 0.5;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, wide, high);
      // what is still in the tangle gets smaller as the thread is drawn out of it
      const out = q < HANG + PULL + READ ? (q - HANG) / PULL : 1 - (q - HANG - PULL - READ) / WIND;
      const used = clamp(out);
      let k = 0;
      const place = (piece: Piece, i: number, n: number) => {
        const f = i / (n - 1);
        const at = piece.from + (piece.to - piece.from) * f;
        // each point leaves the tangle after the one before it
        const go = clamp((used - at * 0.66) / 0.34);
        const e = used >= 1 ? 1 : go <= 0 ? 0 : q < HANG + PULL + READ ? spring(go) : soft(go);
        const r =
          ball * (0.34 + 0.66 * Math.sqrt(1 - used * 0.8)) * (0.72 + 0.28 * Math.sin(at * 61 + 2));
        const a = at * TAU * 11 + turn;
        const tilt = at * TAU * 2.35 + Math.sin(at * 17) * 0.9 + turn * 0.3;
        const [u, v] = [Math.cos(a) * r, Math.sin(a) * r];
        const lean = Math.cos(at * TAU * 3.1 + turn * 0.6);
        const tx = bx + u * Math.cos(tilt) - v * Math.sin(tilt) * lean;
        const ty = by + u * Math.sin(tilt) + v * Math.cos(tilt) * lean;
        const wx = left + piece.x[i] * scale;
        const wy = top + piece.y[i] * scale + Math.sin(t * 1.4 + wx * 0.02) * 1.3;
        let x = tx + (wx - tx) * e;
        let y = ty + (wy - ty) * e;
        // it gives way under the pointer
        const j = k++ * 4;
        if (j + 3 < aside.length) {
          const [hx, hy] = [x + aside[j] - hand.x, y + aside[j + 1] - hand.y];
          const d = Math.hypot(hx, hy) || 1;
          const near = Math.max(0, 1 - d / 74) * hand.push;
          aside[j + 2] += ((hx / d) * near * 5200 - aside[j] * 130 - aside[j + 2] * 9) * dt;
          aside[j + 3] += ((hy / d) * near * 5200 - aside[j + 1] * 130 - aside[j + 3] * 9) * dt;
          aside[j] += aside[j + 2] * dt;
          aside[j + 1] += aside[j + 3] * dt;
          x += aside[j];
          y += aside[j + 1];
        }
        return [x, y];
      };
      word.pieces.forEach((piece, n) => {
        const many = piece.x.length;
        const p: number[][] = [];
        for (let i = 0; i < many; i++) p.push(place(piece, i, many));
        // a bit is only there once the thread has reached it
        const here = n ? soft(clamp((used - Math.min(piece.from, 0.95) * 0.66 - 0.2) / 0.14)) : 1;
        if (here > 0) strand(p, thick * here);
      });
      hand.push *= 0.9;
      if (!calm.matches) raf = requestAnimationFrame(draw);
    };
    const size = () => {
      const box = el.getBoundingClientRect();
      [wide, high, dpr] = [box.width, box.height, Math.min(2, devicePixelRatio || 1)];
      el.width = Math.round(wide * dpr);
      el.height = Math.round(high * dpr);
      if (calm.matches) draw(performance.now());
    };
    const move = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      Object.assign(hand, { x: e.clientX - box.left, y: e.clientY - box.top, push: 1 });
    };
    const again = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    };
    size();
    again();
    const watch = new ResizeObserver(size);
    watch.observe(el);
    addEventListener("pointermove", move, { passive: true });
    calm.addEventListener("change", again);
    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      removeEventListener("pointermove", move);
      calm.removeEventListener("change", again);
    };
  }, []);
  return (
    <canvas
      ref={canvas}
      className={s.yarn}
      role="img"
      aria-label="A tangle of yarn that comes undone and writes what a student says: Oh, I get it!"
    />
  );
}
