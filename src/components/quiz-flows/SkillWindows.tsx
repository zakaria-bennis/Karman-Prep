"use client";
// The skills tile's picture (founder, 2026-12-21): one tile a skill. Each skill the student has
// proven (every level check question on it right) is a window: the place alive behind the whole
// page shows through it, sharp, where everything round it is frosted. The rest stay closed tiles.
// It is a canvas that copies, every frame it is on screen, the part of the place that lies behind
// it (lib/places/stage.ts draws it in .kp-place, over a still picture). With nothing live on the page
// it shows the still, and with neither, a plain dusk.
import { useEffect, useRef } from "react";
import { prefersStill } from "@/lib/painting/motion";
import { eachPicture } from "@/lib/places/stage";
import a from "./plan-art.module.css";
import { SKILLS72 } from "@/lib/skills/ids72";

const COLS = 9;
const ALL = SKILLS72.length;
const ROWS = Math.ceil(ALL / COLS);
const GAP = 0.09; // of a tile's side
/** Where a tile stands, in tiles from the left and the top; a last row that is not full is centered. */
const placeOf = (cell: number) => {
  const row = Math.floor(cell / COLS);
  const inRow = row === ROWS - 1 ? ALL - row * COLS : COLS;
  return { x: (cell % COLS) + (COLS - inRow) / 2, y: row };
};
/** The tiles in the order they open: from the middle outward, a little shuffled; always the same. */
const ORDER = Array.from({ length: ALL }, (_, cell) => {
  const { x, y } = placeOf(cell);
  const off = Math.hypot(x - (COLS - 1) / 2, y - (ROWS - 1) / 2);
  return { cell, key: off + (((cell * 37 + 11) % ALL) / ALL) * 2.6 };
})
  .sort((x, y) => x.key - y.key)
  .map((x) => x.cell);
const TURN = new Map(ORDER.map((cell, n) => [cell, n]));

type Source = HTMLCanvasElement | HTMLImageElement;
const sizeOf = (el: Source) =>
  el instanceof HTMLCanvasElement
    ? { w: el.width, h: el.height }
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

export function SkillWindows({ open: proven }: { open: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const open = Math.max(0, Math.min(ALL, proven));
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const still = prefersStill();
    let frame = 0;
    let seenAt = 0;
    let poster: HTMLImageElement | null = null;
    let posterUrl = "";
    // the live picture can only be read as it is drawn, so its latest is kept, half as sharp
    const live = document.createElement("canvas");
    const leave = eachPicture((picture) => {
      const at = el.getBoundingClientRect();
      if (at.bottom < 0 || at.top > window.innerHeight) return;
      const w = Math.min(960, picture.width);
      const h = Math.round((w * picture.height) / picture.width);
      if (live.width !== w || live.height !== h) {
        live.width = w;
        live.height = h;
      }
      live.getContext("2d")?.drawImage(picture, 0, 0, w, h);
    });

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
      for (let cell = 0; cell < ALL; cell++) {
        const n = TURN.get(cell)!;
        const isOpen = n < open && (still || now - seenAt > 300 + n * 28);
        const { x, y } = placeOf(cell);
        (isOpen ? windows : shut).roundRect(x * step, y * step, side, side, side * 0.24);
      }
      ctx.fillStyle = "rgb(255 255 255 / 0.08)";
      ctx.fill(shut);
      ctx.save();
      ctx.clip(windows);
      // a plain dusk under everything, for a page with no place and no still
      const dusk = ctx.createLinearGradient(0, 0, 0, H);
      dusk.addColorStop(0, "#3A2C78");
      dusk.addColorStop(0.6, "#C4507A");
      dusk.addColorStop(1, "#F6A04A");
      ctx.fillStyle = dusk;
      ctx.fillRect(0, 0, W, H);
      const place = document.querySelector<HTMLElement>(".kp-place");
      if (place) {
        const box = place.getBoundingClientRect();
        const url = /url\("?(.+?)"?\)/.exec(getComputedStyle(place).backgroundImage)?.[1] ?? "";
        if (url && url !== posterUrl) {
          posterUrl = url;
          poster = new Image();
          poster.src = url;
        }
        if (poster?.complete) drawBehind(ctx, poster, box, at, scale);
        const stage = place.querySelector<HTMLElement>(".kp-place-stage");
        if (stage && live.width > 0 && Number(getComputedStyle(stage).opacity) > 0.5)
          drawBehind(ctx, live, box, at, scale);
      }
      ctx.restore();
    }
    frame = requestAnimationFrame(paint);
    return () => {
      cancelAnimationFrame(frame);
      leave();
    };
  }, [open]);
  return (
    <canvas
      ref={canvas}
      className={a.windows}
      style={{ aspectRatio: `${COLS + (COLS - 1) * GAP} / ${ROWS + (ROWS - 1) * GAP}` }}
      aria-hidden="true"
    />
  );
}
