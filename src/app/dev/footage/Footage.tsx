"use client";

// The filmed descent behind the page (/dev/footage). Real footage, cut into frames, drawn on one canvas as
// the visitor scrolls: space (or the upper air in light mode), the sea of cloud, through the cloud, the
// valley. Dev only.
//
// How it stays smooth and light (Emil Kowalski's animation-performance and mobile-native rules):
//   - The first frame is a plain <picture>, in the page's HTML, so it shows before any script runs. A tall
//     screen gets the upright phone frames from the same tag.
//   - Scrolling only records where the page is. One requestAnimationFrame loop eases toward it and draws
//     two frames, the second faded over the first, so the motion is continuous between frames. The loop
//     stops when the camera arrives; nothing runs while the page is still. No React state per frame.
//   - Frames download coarse to fine (frames.ts), at most six at a time, after the page has loaded.
//   - Reduced motion, the footer's "Hold the painting still", or ?still=1: four still moments, chosen by
//     where the page is, and no easing.
import { useEffect, useRef } from "react";
import { motionPaused } from "@/components/site/live/motion";
import {
  STILLS,
  frameUrl,
  loadOrder,
  nearestLoaded,
  sizeFor,
  type Manifest,
  type Mode,
  type Size,
} from "./frames";

type Probe = {
  posterAt?: number;
  firstDrawAt?: number;
  loaded: number;
  total: number;
  size?: Size;
  /** While the camera moves: frames drawn, gaps between them longer than 20 ms (a missed 60 Hz frame),
   *  the longest gap, and the slowest single draw, in ms. */
  ticks: number;
  late: number;
  worstGap: number;
  worstDraw: number;
};

declare global {
  interface Window {
    __footage?: Probe;
  }
}

/** How far through the page the camera lands in the valley; the rest of the page sits on the valley. */
const LANDS_AT = 0.82;

export default function Footage({
  mode,
  stay,
  still: forcedStill,
  counts,
  probe: showProbe = false,
}: {
  mode: Mode;
  /** "journey": the home page's full descent. "rest": the portal's resting frame, barely moving. */
  stay: "journey" | "rest";
  still: boolean;
  counts: Manifest;
  /** ?probe=1: shows the frame timing on screen, for the iPhone simulator, which has no console. */
  probe?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const count = counts[mode];
  const first = stay === "rest" ? count - 1 : 0;

  useEffect(() => {
    const probe: Probe = { loaded: 0, total: count, ticks: 0, late: 0, worstGap: 0, worstDraw: 0 };
    const readout = showProbe ? document.querySelector<HTMLElement>(".ft-probe") : null;
    const show = () => {
      if (readout)
        readout.textContent = `first ${Math.round(probe.posterAt ?? 0)} ms · frames ${probe.loaded}/${count} · drawn ${probe.ticks} · late ${probe.late} · worst gap ${probe.worstGap.toFixed(1)} · worst draw ${probe.worstDraw.toFixed(1)}`;
    };
    window.__footage = probe;
    const poster = document.querySelector<HTMLImageElement>(".ft-poster img");
    // when the first frame's file finished arriving (it is in the HTML, so it shows before any script runs)
    const markPoster = () => {
      const got =
        poster &&
        (performance.getEntriesByName(poster.currentSrc)[0] as
          | PerformanceResourceTiming
          | undefined);
      probe.posterAt ??= got ? got.responseEnd : performance.now();
    };
    if (poster?.complete && poster.naturalWidth) markPoster();
    else poster?.addEventListener("load", markPoster, { once: true });
    if (stay === "rest") return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !ctx) return;

    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const isStill = () => forcedStill || reduce.matches || motionPaused();
    let size: Size = sizeFor(innerWidth, innerHeight);
    probe.size = size;
    let frames: (HTMLImageElement | undefined)[] = new Array(count);
    let target = 0;
    let current = -1;
    let raf = 0;
    let disposed = false;
    let generation = 0;
    let lastTick = 0;

    const progress = () => {
      const room = document.documentElement.scrollHeight - innerHeight;
      const p = room > 0 ? scrollY / (room * LANDS_AT) : 0;
      return Math.min(1, Math.max(0, p));
    };

    const fit = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(innerWidth * dpr);
      canvas.height = Math.round(innerHeight * dpr);
    };

    /** Draws one frame to cover the canvas, as object-fit: cover would. */
    const cover = (img: HTMLImageElement, alpha: number) => {
      const cw = canvas.width;
      const ch = canvas.height;
      const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      const w = img.naturalWidth * s;
      const h = img.naturalHeight * s;
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
    };

    const draw = (pos: number) => {
      const f = pos * (count - 1);
      let i = Math.floor(f);
      const frac = f - i;
      if (!frames[i]) i = nearestLoaded(frames, i);
      const a = frames[i];
      if (!a) return;
      cover(a, 1);
      const b = frames[i + 1];
      if (frac > 0.01 && b && i === Math.floor(f)) cover(b, frac);
      ctx.globalAlpha = 1;
      if (probe.firstDrawAt === undefined) {
        probe.firstDrawAt = performance.now();
        canvas.dataset.on = "";
      }
    };

    const tick = () => {
      raf = 0;
      if (isStill()) {
        const stills = STILLS[mode];
        const k = Math.min(stills.length - 1, Math.floor(target * stills.length));
        current = stills[k];
        draw(current);
        return;
      }
      if (current < 0) current = target;
      current += (target - current) * 0.22;
      if (Math.abs(target - current) < 0.0004) current = target;
      const t0 = performance.now();
      draw(current);
      const t1 = performance.now();
      if (lastTick) {
        const gap = t0 - lastTick;
        probe.ticks++;
        if (gap > 20) probe.late++;
        probe.worstGap = Math.max(probe.worstGap, gap);
        probe.worstDraw = Math.max(probe.worstDraw, t1 - t0);
      }
      if (current !== target) {
        lastTick = t0;
        raf = requestAnimationFrame(tick);
      } else {
        lastTick = 0;
        show();
      }
    };
    const wake = () => {
      target = progress();
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const load = (gen: number) => {
      const order = loadOrder(count);
      let next = 0;
      const one = () => {
        if (disposed || gen !== generation || next >= order.length) return;
        const i = order[next++];
        const img = new Image();
        img.decoding = "async";
        img.src = frameUrl(mode, size, i);
        img
          .decode()
          .then(() => {
            if (disposed || gen !== generation) return;
            frames[i] = img;
            probe.loaded++;
            show();
            // a frame near the camera arrived: redraw
            if (Math.abs(i - Math.round(Math.max(0, current) * (count - 1))) < 20) wake();
          })
          .catch(() => {})
          .finally(one);
      };
      for (let k = 0; k < 6; k++) one();
    };

    const restart = () => {
      generation++;
      frames = new Array(count);
      probe.loaded = 0;
      probe.size = size;
      load(generation);
    };

    const onResize = () => {
      fit();
      const s = sizeFor(innerWidth, innerHeight);
      if (s !== size) {
        size = s;
        restart();
      }
      wake();
    };

    fit();
    target = progress();
    // wait for the page itself to finish loading, so the frames never compete with its own files
    const begin = () => restart();
    if (document.readyState === "complete") begin();
    else addEventListener("load", begin, { once: true });

    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", onResize);
    reduce.addEventListener("change", wake);
    document.addEventListener("karman:motion", wake);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      removeEventListener("scroll", wake);
      removeEventListener("resize", onResize);
      removeEventListener("load", begin);
      reduce.removeEventListener("change", wake);
      document.removeEventListener("karman:motion", wake);
    };
  }, [count, mode, stay, forcedStill, showProbe]);

  return (
    <>
      <div
        className="ft-stage"
        data-stay={stay}
        data-still={forcedStill ? "" : undefined}
        aria-hidden="true"
      >
        <picture className="ft-poster">
          <source media="(orientation: portrait)" srcSet={frameUrl(mode, "phone", first)} />
          <img
            src={frameUrl(mode, "desktop", first)}
            alt=""
            fetchPriority="high"
            decoding="async"
          />
        </picture>
        {stay === "journey" && <canvas ref={canvasRef} className="ft-canvas" />}
      </div>
      {showProbe && <p className="ft-probe" aria-hidden="true" />}
    </>
  );
}
