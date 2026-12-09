"use client";

// The filmed descent behind the site and the portals (founder, 2026-12-08: real footage played as the
// visitor scrolls; approved 2026-12-09). Space in dark mode, the upper air in light mode, down through the
// cloud into a valley at sunset. Cut into frames (lib/footage/frames.ts) and drawn on one canvas.
//
//   journey  the home page: the whole descent, flown by scrolling, or by the page itself (`drive="steps"`:
//            the guided forms send `karman:fly` with a number from 0 to 1 as each answer goes in).
//   rest     every other page and the portals: the valley's last frame, drifting slowly in. No canvas,
//            no script: a picture on the compositor.
//
// How it stays smooth and light (Emil Kowalski's animation-performance and mobile-native rules):
//   - The first picture is a CSS background in the page's own HTML, so it shows before any script runs,
//     and only the one for this mode and this screen shape is ever downloaded.
//   - Scrolling only records where the page is. One requestAnimationFrame loop eases toward it and draws
//     two frames, the second faded over the first, so the motion is continuous between frames. The loop
//     stops when the camera arrives; nothing runs while the page is still. No React state per frame.
//   - Frames download coarse to fine, at most six at a time, after the page has finished loading.
//   - Pinched bigger, the canvas keeps its size and its last frame (lib/flight/hold.ts), so a phone's
//     graphics memory never doubles under it.
//   - Reduced motion, or the page's own "hold still" setting: four still moments, chosen by where the page
//     is, and no easing. The rest frame stops drifting.
import { useEffect, useRef, type CSSProperties } from "react";
import { onZoom, zoomed } from "@/lib/flight/hold";
import {
  COUNTS,
  STILLS,
  frameUrl,
  loadOrder,
  nearestLoaded,
  sizeFor,
  type Mode,
  type Size,
} from "@/lib/footage/frames";
import styles from "./footage.module.css";

/** Where the camera lands in the valley, as a share of the page; the rest of the page sits on the valley. */
const LANDS_AT = 0.82;

const url = (mode: Mode, size: Size, i: number) => `url("${frameUrl(mode, size, i)}")`;

export default function Footage({
  mode,
  stay,
  drive = "scroll",
  isStill,
  stillEvent,
  veil = false,
}: {
  /** A fixed mode, or "site": follow the website's own switch (`data-mode` on #ks). */
  mode: Mode | "site";
  stay: "journey" | "rest";
  drive?: "scroll" | "steps";
  /** Whether motion is held still (reduced motion is always checked too). */
  isStill: () => boolean;
  /** The event, on document or window, that says the hold-still setting changed. */
  stillEvent: string;
  /** A dusk veil over the rest frame, so words in a dense page stay readable on its bright sky. */
  veil?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const still = useRef(isStill);
  useEffect(() => {
    still.current = isStill;
  }, [isStill]);

  // pinched bigger: the rest frame stops drifting (as the journey's canvas stops drawing), so Safari is
  // not asked to re-tile a moving full-screen layer at five times its size (pinch crash, 2026-12-09)
  const stageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const stop = new AbortController();
    const sync = () => {
      if (zoomed()) stage.dataset.zoomed = "";
      else delete stage.dataset.zoomed;
    };
    sync();
    onZoom(sync, stop.signal);
    return () => stop.abort();
  }, []);

  useEffect(() => {
    if (stay === "rest") return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !ctx) return;
    const ks = document.getElementById("ks");
    const modeNow = (): Mode =>
      mode === "site" ? (ks?.dataset.mode === "light" ? "light" : "dark") : mode;

    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const held = () => reduce.matches || still.current();
    let film: Mode = modeNow();
    let size: Size = sizeFor(innerWidth, innerHeight);
    let frames: (HTMLImageElement | undefined)[] = [];
    let target = 0;
    let current = -1;
    let flown = Number(ks?.dataset.flown) || 0;
    let raf = 0;
    let disposed = false;
    let generation = 0;

    const progress = () => {
      if (drive === "steps") return Math.min(1, Math.max(0, flown));
      const room = document.documentElement.scrollHeight - innerHeight;
      const p = room > 0 ? scrollY / (room * LANDS_AT) : 0;
      return Math.min(1, Math.max(0, p));
    };

    const fit = () => {
      if (zoomed()) return;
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
      const f = pos * (COUNTS[film] - 1);
      let i = Math.floor(f);
      const frac = f - i;
      if (!frames[i]) i = nearestLoaded(frames, i);
      const a = frames[i];
      if (!a) return;
      cover(a, 1);
      const b = frames[i + 1];
      if (frac > 0.01 && b && i === Math.floor(f)) cover(b, frac);
      ctx.globalAlpha = 1;
      canvas.dataset.on = "";
    };

    const tick = () => {
      raf = 0;
      // pinched bigger: hold the last frame until the page is back at its own size
      if (zoomed()) return;
      if (held()) {
        const stills = STILLS[film];
        current = stills[Math.min(stills.length - 1, Math.floor(target * stills.length))];
        draw(current);
        return;
      }
      if (current < 0) current = target;
      current += (target - current) * 0.22;
      if (Math.abs(target - current) < 0.0004) current = target;
      draw(current);
      if (current !== target) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      target = progress();
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const load = (gen: number) => {
      const order = loadOrder(COUNTS[film]);
      let next = 0;
      const one = () => {
        if (disposed || gen !== generation || next >= order.length) return;
        const i = order[next++];
        const img = new Image();
        img.decoding = "async";
        img.src = frameUrl(film, size, i);
        img
          .decode()
          .then(() => {
            if (disposed || gen !== generation) return;
            frames[i] = img;
            // a frame near the camera arrived: redraw
            if (Math.abs(i - Math.round(Math.max(0, current) * (COUNTS[film] - 1))) < 20) wake();
          })
          .catch(() => {})
          .finally(one);
      };
      for (let k = 0; k < 6; k++) one();
    };

    const restart = () => {
      generation++;
      frames = new Array(COUNTS[film]);
      delete canvas.dataset.on;
      load(generation);
    };

    const onResize = () => {
      fit();
      const s = sizeFor(innerWidth, innerHeight);
      if (s !== size && !zoomed()) {
        size = s;
        restart();
      }
      wake();
    };
    // the site's light or dark switch: the other film
    const onMode = () => {
      const m = modeNow();
      if (m === film) return;
      film = m;
      restart();
      wake();
    };
    const onFly = (e: Event) => {
      flown = Number((e as CustomEvent).detail) || 0;
      wake();
    };

    fit();
    target = progress();
    // wait for the page itself to finish loading, so the frames never compete with its own files
    const begin = () => restart();
    if (document.readyState === "complete") begin();
    else addEventListener("load", begin, { once: true });

    const stop = new AbortController();
    const signal = stop.signal;
    addEventListener("scroll", wake, { passive: true, signal });
    addEventListener("resize", onResize, { signal });
    onZoom(onResize, signal);
    reduce.addEventListener("change", wake, { signal });
    document.addEventListener(stillEvent, wake, { signal });
    window.addEventListener(stillEvent, wake, { signal });
    if (drive === "steps") document.addEventListener("karman:fly", onFly, { signal });
    const watch = new MutationObserver(onMode);
    if (mode === "site" && ks)
      watch.observe(ks, { attributes: true, attributeFilter: ["data-mode"] });
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      stop.abort();
      watch.disconnect();
      removeEventListener("load", begin);
    };
  }, [mode, stay, drive, stillEvent]);

  // the first picture, for each mode and each screen shape; the stylesheet shows the one that applies
  const first = (m: Mode) => (stay === "rest" ? COUNTS[m] - 1 : 0);
  const pictures = {
    "--ft-dark-wide": url("dark", "desktop", first("dark")),
    "--ft-dark-tall": url("dark", "phone", first("dark")),
    "--ft-light-wide": url("light", "desktop", first("light")),
    "--ft-light-tall": url("light", "phone", first("light")),
  } as CSSProperties;

  return (
    <div
      ref={stageRef}
      className={styles.stage}
      style={pictures}
      data-stay={stay}
      data-mode={mode}
      data-veil={veil || undefined}
      aria-hidden="true"
    >
      <div className={styles.poster} />
      {stay === "journey" && <canvas ref={canvasRef} className={styles.canvas} />}
    </div>
  );
}
