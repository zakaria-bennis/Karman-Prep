"use client";

// The preview home page's one move (preview.css: words come up from far away and leave past the visitor) for
// browsers without CSS scroll-driven animations: Safari before 26 (iOS 18 and older) and Firefox. Phones in
// Safari are the main audience, so every one of them gets the moving page; only reduced motion gets the still
// one. The same keyframes and ranges as preview.css run here as paused Web Animations whose time is set from
// one passive scroll listener, once a frame. Positions are layout positions (offsetTop), measured on load
// and resize, never while the words are moving.
import { useEffect } from "react";

type Range = (y: number, h: number, vh: number) => [near: number, past: number];

const TOP = 110; /* the timeline's inset for the top bar, as view(block 110px 0px) */
const clamp = (n: number) => Math.min(1, Math.max(0, n));

/* headings and lines: entry 0% to entry 90%, exit 25% to exit 100% */
const line: Range = (y, h, vh) => {
  const m = Math.max(1, Math.min(h, vh - TOP));
  const entry = (vh - y) / m;
  const exit = (TOP + m - (y + h)) / m;
  return [clamp(entry / 0.9), clamp((exit - 0.25) / 0.75)];
};
/* blocks: entry 0% to entry + 30vh, exit end - 30vh to exit end */
const block: Range = (y, h, vh) => {
  const run = vh * 0.3;
  return [clamp((vh - y) / run), clamp(1 - (y + h - TOP) / run)];
};

const NEAR = [{ opacity: 0, transform: "translate3d(0, 10vh, 0) scale(0.92)" }, {}];
const PAST = [{}, { opacity: 0, transform: "translate3d(0, -5vh, 0) scale(1.08)" }];
const NEAR_BLOCK = [{ opacity: 0, transform: "translate3d(0, 8vh, 0)" }, {}];
const PAST_BLOCK = [{}, { opacity: 0, transform: "translate3d(0, -4vh, 0)" }];

function top(el: HTMLElement): number {
  let y = 0;
  let n: HTMLElement | null = el;
  while (n) {
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return y;
}

export default function FlyFallback() {
  useEffect(() => {
    const ks = document.getElementById("ks");
    const main = document.getElementById("main");
    if (!ks || !main) return;
    const forced = process.env.NODE_ENV !== "production" && /[?&]nosdt\b/.test(location.search);
    if (!forced && CSS.supports("animation-timeline: view()")) return;
    if (forced) ks.classList.add("pv-nosdt"); /* dev: switches preview.css's own timelines off */

    type Fly = {
      el: HTMLElement;
      range: Range;
      near: Animation;
      past: Animation;
      y: number;
      h: number;
      /* a held (sticky) box it sits in: its place on screen is read live, as the browser's timeline does */
      held: HTMLElement | null;
    };
    let flies: Fly[] = [];
    let raf = 0;

    const stop = () => {
      for (const f of flies) {
        f.near.cancel();
        f.past.cancel();
      }
      flies = [];
    };
    const start = () => {
      stop();
      if (ks.classList.contains("still-motion")) return;
      for (const el of main.querySelectorAll<HTMLElement>(".fly")) {
        const big = el.matches(".pv-block, .inner, .pv-sheet");
        const opts: KeyframeAnimationOptions = { duration: 1000, fill: "both", easing: "linear" };
        const near = el.animate(big ? NEAR_BLOCK : NEAR, opts);
        const past = el.animate(big ? PAST_BLOCK : PAST, opts);
        near.pause();
        past.pause();
        flies.push({ el, range: big ? block : line, near, past, y: 0, h: 0, held: null });
      }
      measure();
    };
    const measure = () => {
      for (const f of flies) {
        f.held = null;
        for (let n = f.el.parentElement; n && n !== main; n = n.parentElement)
          if (getComputedStyle(n).position === "sticky") f.held = n;
        f.y = f.held ? top(f.el) - top(f.held) : top(f.el);
        f.h = f.el.offsetHeight;
      }
      tick();
    };
    const tick = () => {
      raf = 0;
      const vh = innerHeight;
      const sy = scrollY;
      /* read every held box's place first, then write, so the page is laid out once a frame */
      const at = flies.map((f) => (f.held ? f.held.getBoundingClientRect().top + f.y : f.y - sy));
      flies.forEach((f, i) => {
        const y = at[i];
        if (y > vh + 50 && f.near.currentTime === 0) return; /* far below and already at rest */
        const [n, p] = f.range(y, f.h, vh);
        f.near.currentTime = n * 1000;
        f.past.currentTime = p * 1000;
      });
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    start();
    const modes = new MutationObserver(() => {
      const still = ks.classList.contains("still-motion");
      if (still && flies.length) stop();
      else if (!still && !flies.length) start();
    });
    modes.observe(ks, { attributes: true, attributeFilter: ["class"] });
    const size = new ResizeObserver(measure);
    size.observe(main);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", measure, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      modes.disconnect();
      size.disconnect();
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", measure);
      stop();
      ks.classList.remove("pv-nosdt");
    };
  }, []);
  return null;
}
