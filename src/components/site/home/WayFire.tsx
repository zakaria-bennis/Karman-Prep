"use client";

// The fire behind the time trial's stopwatch (fire.ts), on a canvas under the drawing, so the case stands in front of
// its own flames. It burns only while its card is on the screen. Under reduced motion, or with the footer's still
// button pressed, one moment of it stands still.
import { useEffect, useRef } from "react";
import { FINE, Fire, H } from "./fire";
import { WATCH } from "./WayArtMore";

/** Units of the drawing (376 by 220) to one cell of the fire, which burns in the left part of it. */
const CELL = 2;
const ACROSS = (376 / CELL) * FINE;
const HIGH = H * FINE;
/** Steps before the first picture: the flames are already up. They are taken a few milliseconds at a time while the card
 *  is still off the screen: all at once they stopped a quick scroll for a tenth of a second or more (2026-12-31). */
const LIT = 150;
const SLICE_MS = 4;
/** Two steps of a sixtieth of a second make one picture: 30 a second are plenty for a small flame. */
const EVERY_MS = 1000 / 30;

export default function WayFire() {
  const at = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = at.current;
    const pen = canvas?.getContext("2d");
    if (!canvas || !pen) return;
    const ks = document.getElementById("ks");
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const still = () => calm.matches || !!ks?.classList.contains("still-motion");
    const picture = pen.createImageData(ACROSS, HIGH);
    const fire = new Fire({ x: WATCH.x / CELL, y: WATCH.y / CELL, r: WATCH.r / CELL });
    let lit = 0;
    let lighting: ReturnType<typeof setTimeout> | undefined;
    let raf = 0;
    let last = 0;
    const paint = () => {
      fire.paint(picture.data, ACROSS);
      pen.putImageData(picture, 0, 0);
    };
    const light = () => {
      const from = performance.now();
      while (lit < LIT && performance.now() - from < SLICE_MS) {
        fire.step();
        lit++;
      }
      if (lit < LIT) lighting = setTimeout(light, 12);
      else paint();
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < EVERY_MS - 2 || lit < LIT || still() || document.hidden) return;
      last = now;
      fire.step();
      fire.step();
      paint();
    };
    const seen = new IntersectionObserver(
      ([e]) => {
        cancelAnimationFrame(raf);
        if (!e.isIntersecting) return;
        raf = requestAnimationFrame(frame);
      },
      { rootMargin: "80px" }
    );
    seen.observe(canvas);
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        light();
      },
      { rootMargin: "250%" }
    );
    near.observe(canvas);
    return () => {
      seen.disconnect();
      near.disconnect();
      clearTimeout(lighting);
      cancelAnimationFrame(raf);
    };
  }, []);
  return <canvas ref={at} className="way-fire" width={ACROSS} height={HIGH} />;
}
