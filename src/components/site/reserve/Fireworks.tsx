"use client";

// Fireworks over the whole screen, for the welcome after a plan is paid (founder, 2026-11-28: the
// fireworks, and fuller). Rockets climb from the foot of the screen leaving a trail, then burst into
// two rings of sparks that fall, twinkle and fade. Drawn on one canvas; every number comes from the
// frame count, so it plays the same each time. Reduced motion draws nothing.
import { useEffect, useRef } from "react";
import { onStill, prefersStill } from "@/lib/painting/motion";

const COLORS = ["#f3c94b", "#ffe9a8", "#8fb0ff", "#7fe0c0", "#ff9d7a", "#e2a23b", "#c9a6ff"];
const ROCKETS = 18;
/** Frames between rockets: quick at first, then slowing to a finish. */
const GAP = 13;

interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  fade: number;
  c: string;
  r: number;
  /** A rocket bursts at this height, as a share of the screen; a spark has none. */
  top?: number;
  n: number;
}

const rnd = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

export default function Fireworks() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext("2d");
    if (!c || !g || prefersStill()) return;
    const dpr = Math.min(window.devicePixelRatio, 2);
    const size = () => {
      c.width = window.innerWidth * dpr;
      c.height = window.innerHeight * dpr;
    };
    size();
    window.addEventListener("resize", size);
    const dots: Dot[] = [];
    let frame = 0;
    let raf = 0;

    const launch = (n: number) => {
      // the sides first, so the words in the middle stay clear, then everywhere
      const side = n % 2 ? 0.52 + 0.42 * rnd(n + 1) : 0.06 + 0.42 * rnd(n + 1);
      dots.push({
        x: side * c.width,
        y: c.height + 10,
        vx: (rnd(n + 5) - 0.5) * 1.6 * dpr,
        vy: -(c.height / 46) * (0.9 + 0.25 * rnd(n + 3)),
        life: 1,
        fade: 0,
        c: "#fff4cf",
        r: 2.2 * dpr,
        top: 0.1 + 0.3 * rnd(n + 2),
        n,
      });
    };
    const burst = (at: Dot) => {
      const col = COLORS[at.n % COLORS.length];
      const big = at.n % 3 === 0;
      for (const [count, speed, tint] of [
        [big ? 120 : 84, big ? 8.5 : 6.4, col],
        [46, big ? 4.6 : 3.4, "#ffffff"],
      ] as const) {
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + rnd(at.n + i) * 0.12;
          const sp = speed * (0.82 + 0.36 * rnd(at.n * 31 + i)) * dpr;
          dots.push({
            x: at.x,
            y: at.y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            life: 1,
            fade: 0.0085 + 0.006 * rnd(i + at.n * 7),
            c: i % 5 === 0 ? "#ffffff" : tint,
            r: (1.3 + 1.7 * rnd(i + at.n)) * dpr,
            n: i,
          });
        }
      }
    };
    const tick = () => {
      frame++;
      const sent = Math.floor(frame / GAP);
      if (frame % GAP === 1 && sent < ROCKETS) {
        launch(sent);
        // the opening and the finish go up in pairs
        if (sent < 4 || sent > ROCKETS - 5) launch(sent + 40);
      }
      // each frame wipes a little of the last, so everything that moves leaves a trail
      g.globalCompositeOperation = "destination-out";
      g.globalAlpha = 0.2;
      g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = "lighter";
      for (let i = dots.length - 1; i >= 0; i--) {
        const d = dots[i];
        d.x += d.vx;
        d.y += d.vy;
        if (d.top !== undefined) {
          d.vy *= 0.975;
          if (d.y < d.top * c.height || d.vy > -1.2 * dpr) {
            dots.splice(i, 1);
            burst(d);
            continue;
          }
        } else {
          d.vx *= 0.968;
          d.vy = d.vy * 0.968 + 0.075 * dpr;
          d.life -= d.fade;
          if (d.life <= 0) {
            dots.splice(i, 1);
            continue;
          }
        }
        // sparks twinkle as they die
        const twinkle = d.top === undefined && d.life < 0.45 ? 0.45 + 0.55 * rnd(frame + d.n) : 1;
        g.globalAlpha = Math.min(d.life * 1.4, 1) * twinkle;
        g.fillStyle = d.c;
        g.beginPath();
        g.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        g.fill();
      }
      if (sent < ROCKETS + 1 || dots.length) raf = requestAnimationFrame(tick);
      else g.clearRect(0, 0, c.width, c.height);
    };
    raf = requestAnimationFrame(tick);
    // less motion: an empty sky
    const off = onStill(() => {
      cancelAnimationFrame(raf);
      g.clearRect(0, 0, c.width, c.height);
    });
    return () => {
      off();
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
    };
  }, []);
  return <canvas ref={ref} className="pw-sky" aria-hidden="true" />;
}
