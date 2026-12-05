"use client";

// The preview home page's opening (2026-12-04): the claim printed on Karman's paper, with the number cut out
// of it so the peaks catching the sunrise show through. Scrolling dives through the zero: the cut grows about
// a point inside the zero's stroke until the world fills the screen, and the words and buttons ride the
// paper and fade. The growth is exponential, so every bit of scroll feels the same speed.
//
// The words are ordinary HTML (readable before any script runs, then cut by paper.ts). Held still (reduced
// motion, or the footer's "Hold the painting still"), there is no dive: the sheet scrolls away like a page.
// The section's height gives the dive its scroll; the stage inside it is sticky. If the canvas cannot start
// (iOS under memory pressure), the opening stays plain: the HTML number on plain paper, scrolling like a page.
import { useEffect, useRef, type ReactNode } from "react";
import { Paper } from "./paper";

/** How much of the section's scroll the dive takes, after a short rest at the top. */
const REST = 0.03;
const DIVE = 0.86;
/** The zoom at which the words have gone. */
const WORDS_GONE = 3.2;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export default function PaperOpening({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ks = document.getElementById("ks");
    const host = stage.current;
    const cv = canvas.current;
    const words = sheet.current;
    const section = host?.parentElement;
    if (!ks || !host || !cv || !words || !section) return;
    const paper = new Paper({ host, canvas: cv });
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let plain = false;
    const still = () => plain || reduce.matches || ks.classList.contains("still-motion");
    let top = 0,
      span = 1,
      zMax = 60,
      at = { x: 0, y: 0 },
      raf = 0,
      shown = -1,
      gone = false,
      ready = false;

    const measure = () => {
      paper.layout();
      const z = paper.zero();
      at = { x: z.x, y: z.y };
      const diag = Math.hypot(host.clientWidth, host.clientHeight);
      zMax = Math.max(8, (diag / Math.max(4, z.stroke)) * 2.4);
      top = section.getBoundingClientRect().top + scrollY;
      span = Math.max(1, section.offsetHeight - host.offsetHeight);
      words.style.transformOrigin = `${at.x}px ${at.y}px`;
      shown = -1;
      gone = false;
      frame();
    };

    const frame = () => {
      raf = 0;
      const z = still() ? 0 : clamp01((scrollY - top - REST * span) / (DIVE * span));
      if (z === shown) return;
      shown = z;
      const zoom = Math.exp(Math.pow(z, 1.5) * Math.log(zMax));
      const through = z >= 1;
      cv.style.visibility = through ? "hidden" : "";
      if (!through && !plain) paper.draw(zoom, at);
      const fade = clamp01((zoom - 1.4) / (WORDS_GONE - 1.4));
      /* once the words have faded they stop growing and stop updating: a phone must not hold a layer
         sixty times the screen */
      if (fade >= 1 && gone) return;
      gone = fade >= 1;
      const wz = Math.min(zoom, WORDS_GONE);
      words.style.transform = wz > 1.0001 ? `scale(${wz})` : "";
      words.style.opacity = fade > 0 ? String(1 - fade) : "";
      words.style.visibility = gone ? "hidden" : "";
      words.toggleAttribute("inert", fade > 0.5);
      words.style.willChange = z > 0 && !gone ? "transform, opacity" : "";
    };
    const onScroll = () => {
      if (!raf && ready) raf = requestAnimationFrame(frame);
    };

    let off = false;
    const start = () => {
      if (off) return;
      ready = true;
      paper.layout();
      paper.draw(1, { x: host.clientWidth / 2, y: host.clientHeight / 2 });
      plain = !paper.ok();
      /* the cut is only shown when the canvas really draws; otherwise the plain number stays */
      section.classList.toggle("pv-plain", plain);
      host.toggleAttribute("data-cut-ready", !plain);
      measure();
    };
    document.fonts.ready.then(start, start);
    const size = new ResizeObserver(() => ready && measure());
    size.observe(host);
    size.observe(section);
    /* a late font swap moves the words without resizing the stage */
    for (const el of host.querySelectorAll<HTMLElement>(".pv-say, [data-cut]")) size.observe(el);
    addEventListener("scroll", onScroll, { passive: true });
    /* the light and dark switch eases the paper with the page; the still button stops or starts the dive.
       Other class changes on the page (it toggles one at the first bit of scroll) are not ours. */
    let wasStill = still(),
      easing = 0;
    const repaint = () => {
      paper.paint();
      shown = -1;
      gone = false;
      if (ready) frame();
    };
    const ease = () => {
      easing = 0;
      if (!ready) return;
      const on = ks.classList.contains("theming");
      paper.paint(on);
      paper.draw();
      if (on) easing = requestAnimationFrame(ease);
      else repaint();
    };
    const modes = new MutationObserver(() => {
      if (ks.classList.contains("theming") && !easing) easing = requestAnimationFrame(ease);
      if (still() !== wasStill) {
        wasStill = still();
        repaint();
      }
    });
    modes.observe(ks, { attributes: true, attributeFilter: ["data-mode", "class"] });
    const onReduce = () => {
      wasStill = still();
      repaint();
    };
    reduce.addEventListener("change", onReduce);
    return () => {
      off = true;
      paper.dispose();
      cancelAnimationFrame(raf);
      cancelAnimationFrame(easing);
      size.disconnect();
      modes.disconnect();
      removeEventListener("scroll", onScroll);
      reduce.removeEventListener("change", onReduce);
    };
  }, []);

  return (
    <div className="pv-stage" ref={stage}>
      <canvas className="pv-paper" ref={canvas} aria-hidden="true" />
      <div className="pv-words" ref={sheet}>
        {children}
      </div>
    </div>
  );
}
