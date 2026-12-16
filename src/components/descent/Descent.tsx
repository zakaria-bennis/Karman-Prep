"use client";

// The endless descent as the page's background (lab, 2026-12-09; lib/descent/engine.ts). It falls on its
// own, slowly, and scrolling the page takes it deeper. It follows the website's light and dark switch
// (`data-mode` on #ks): dark is night, light is day, with a slow fade between them.
//
// Calm and light on purpose: one requestAnimationFrame loop with no React state per frame; it stops while
// the tab is hidden or the page is pinched bigger (lib/flight/hold.ts); reduced motion, or the page's own
// "hold still" setting, draws one still picture and redraws it only when the mode or the size changes.
import { useEffect, useRef } from "react";
import { createDescent } from "@/lib/descent/engine";
import { onZoom, zoomed } from "@/lib/flight/hold";
import styles from "./descent.module.css";

/** Scenes per second when the page is still: about twenty seconds a scene. */
const AUTO = 0.05;
/** Scenes per screen height scrolled. */
const PER_SCREEN = 0.4;

/** A page may ask the fall to rush for a moment (the home page's opening, NumberOpening.tsx): `speed` extra
 *  scenes per second, fading away over about `fade` seconds. */
export type Rush = { speed: number; fade: number };
export const RUSH_EVENT = "karman:descent-rush";

export default function Descent({ isStill }: { isStill?: () => boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ks = document.getElementById("ks");
    if (!canvas) return;
    const phone = matchMedia("(max-width: 700px)").matches;
    const engine = createDescent(canvas, { resolution: phone ? 0.5 : 0.7 });
    if (!engine) return;
    // the hero's haze was made for the film; the descent is darker, so it needs less
    const mists = Array.from(ks?.querySelectorAll<HTMLElement>(".mist") ?? []);
    for (const m of mists) m.style.opacity = "0.5";
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const still = () => reduce.matches || !!isStill?.();
    const isDay = () => (ks?.dataset.mode === "light" ? 1 : 0);

    let day = isDay();
    let depth = (window.scrollY / window.innerHeight) * PER_SCREEN;
    let auto = 0;
    let rush = 0;
    let fade = 1;
    let last = performance.now();
    let raf = 0;
    const t0 = last;

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!still()) auto += dt * (AUTO + rush);
      rush *= Math.exp(-dt / fade);
      const target = auto + (window.scrollY / window.innerHeight) * PER_SCREEN;
      depth += (target - depth) * (1 - Math.exp(-dt * 3));
      day += (isDay() - day) * (1 - Math.exp(-dt * 2));
      engine.draw(Math.max(0, depth), (now - t0) / 1000, day);
      canvas.dataset.on = "";
      raf = still() || zoomed() || document.hidden ? 0 : requestAnimationFrame(frame);
    };
    const kick = () => {
      if (raf || zoomed()) return;
      last = performance.now();
      if (still()) {
        day = isDay();
        depth = auto + (window.scrollY / window.innerHeight) * PER_SCREEN;
        frame(last);
      } else raf = requestAnimationFrame(frame);
    };
    const resize = () => {
      engine.resize();
      kick();
    };

    const onRush = (e: Event) => {
      const r = (e as CustomEvent<Rush>).detail;
      rush = r.speed;
      fade = Math.max(0.1, r.fade);
      kick();
    };

    kick();
    document.addEventListener(RUSH_EVENT, onRush);
    const mode = new MutationObserver(kick);
    if (ks) mode.observe(ks, { attributes: true, attributeFilter: ["data-mode"] });
    const offZoom = onZoom(kick);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", kick);
    document.addEventListener("karman:motion", kick);
    reduce.addEventListener("change", kick);
    return () => {
      cancelAnimationFrame(raf);
      mode.disconnect();
      offZoom();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", kick);
      document.removeEventListener("karman:motion", kick);
      reduce.removeEventListener("change", kick);
      document.removeEventListener(RUSH_EVENT, onRush);
      engine.destroy();
      for (const m of mists) m.style.opacity = "";
    };
  }, [isStill]);

  return (
    <div className={styles.stage} aria-hidden="true">
      <canvas ref={ref} className={styles.canvas} />
      <div className={styles.veil} />
    </div>
  );
}
