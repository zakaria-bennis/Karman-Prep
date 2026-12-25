"use client";
// The skills tile's picture (founder, 2026-12-21): 72 tiles, one a skill. Each skill the student has
// proven (every level check question on it right) is a window: the film playing behind the whole
// page shows through it, sharp, where everything round it is frosted. The rest stay closed tiles.
// It is a canvas that copies, every frame it is on screen, the part of the film that lies behind
// it (lib/film puts the film in .kp-film: two videos that take turns, over a still picture). With
// no film on the page it shows the still, and with neither, a plain dusk.
import { useEffect, useRef } from "react";
import { prefersStill } from "@/lib/painting/motion";
import a from "./plan-art.module.css";

const COLS = 9;
const ROWS = 8;
const GAP = 0.09; // of a tile's side
/** The tiles in the order they open: from the middle outward, a little shuffled; always the same. */
const ORDER = Array.from({ length: COLS * ROWS }, (_, cell) => {
  const dx = (cell % COLS) - (COLS - 1) / 2;
  const dy = Math.floor(cell / COLS) - (ROWS - 1) / 2;
  return { cell, key: Math.hypot(dx, dy) + (((cell * 37 + 11) % 72) / 72) * 2.6 };
})
  .sort((x, y) => x.key - y.key)
  .map((x) => x.cell);
const TURN = new Map(ORDER.map((cell, n) => [cell, n]));

type Source = HTMLVideoElement | HTMLImageElement;
const sizeOf = (el: Source) =>
  el instanceof HTMLVideoElement
    ? { w: el.videoWidth, h: el.videoHeight }
    : { w: el.naturalWidth, h: el.naturalHeight };

/** Draws the part of `el` (shown at `box`, cover-fitted) that lies behind `at`, into `at`'s space. */
function drawBehind(
  ctx: CanvasRenderingContext2D,
  el: Source,
  box: DOMRect,
  at: DOMRect,
  scale: number
) {
  const { w, h } = sizeOf(el);
  if (!w || !h || !box.width || !box.height) return false;
  const fit = Math.max(box.width / w, box.height / h);
  const left = box.left + (box.width - w * fit) / 2;
  const top = box.top + (box.height - h * fit) / 2;
  ctx.drawImage(
    el,
    (left - at.left) * scale,
    (top - at.top) * scale,
    w * fit * scale,
    h * fit * scale
  );
  return true;
}

export function SkillWindows({ open: proven, of }: { open: number; of: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const all = COLS * ROWS;
  // there is one skill more than tiles (the 73rd, 2026-12-25): the last tile opens with the last skill
  const open = proven >= of ? all : Math.max(0, Math.min(all - 1, proven));
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const still = prefersStill();
    let frame = 0;
    let seenAt = 0;
    let poster: HTMLImageElement | null = null;
    let posterUrl = "";

    function paint(now: number) {
      frame = requestAnimationFrame(paint);
      if (!el || !ctx) return;
      const at = el.getBoundingClientRect();
      if (!at.width || at.bottom < 0 || at.top > window.innerHeight) return;
      if (!seenAt) seenAt = now;
      const scale = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.round(at.width * scale);
      const H = Math.round(at.height * scale);
      if (el.width !== W || el.height !== H) {
        el.width = W;
        el.height = H;
      }
      ctx.clearRect(0, 0, W, H);
      const side = W / (COLS + (COLS - 1) * GAP);
      const step = side * (1 + GAP);
      const shut = new Path2D();
      const windows = new Path2D();
      for (let cell = 0; cell < all; cell++) {
        const n = TURN.get(cell)!;
        const isOpen = n < open && (still || now - seenAt > 300 + n * 28);
        (isOpen ? windows : shut).roundRect(
          (cell % COLS) * step,
          Math.floor(cell / COLS) * step,
          side,
          side,
          side * 0.24
        );
      }
      ctx.fillStyle = "rgb(255 255 255 / 0.08)";
      ctx.fill(shut);
      ctx.save();
      ctx.clip(windows);
      // a plain dusk under everything, for a page with no film and no still
      const dusk = ctx.createLinearGradient(0, 0, 0, H);
      dusk.addColorStop(0, "#3A2C78");
      dusk.addColorStop(0.6, "#C4507A");
      dusk.addColorStop(1, "#F6A04A");
      ctx.fillStyle = dusk;
      ctx.fillRect(0, 0, W, H);
      const film = document.querySelector<HTMLElement>(".kp-film");
      if (film) {
        const box = film.getBoundingClientRect();
        const url = /url\("?(.+?)"?\)/.exec(getComputedStyle(film).backgroundImage)?.[1] ?? "";
        if (url && url !== posterUrl) {
          posterUrl = url;
          poster = new Image();
          poster.src = url;
        }
        if (poster?.complete) drawBehind(ctx, poster, box, at, scale);
        const stage = film.querySelector<HTMLElement>(".kp-film-stage");
        if (stage && Number(getComputedStyle(stage).opacity) > 0.5)
          for (const video of stage.querySelectorAll("video")) {
            const alpha = Number(getComputedStyle(video).opacity);
            if (alpha < 0.02 || video.readyState < 2) continue;
            ctx.globalAlpha = alpha;
            drawBehind(ctx, video, box, at, scale);
          }
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, [all, open]);
  return <canvas ref={canvas} className={a.windows} aria-hidden="true" />;
}
