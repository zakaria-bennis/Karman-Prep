"use client";
// The pencil's surface for one pane (spec: Pencil). Strokes are stored against what they were
// drawn on (word, figure, choice) and placed again on every layout change.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { frameFor, placeOf, toAnchored, toPane, type AnchorLayout } from "@/lib/quiz/ink/anchor";
import { enclosedBadge } from "@/lib/quiz/ink/closed-stroke";
import { canvasScale, capStroke, simplifyStroke } from "@/lib/quiz/ink/document";
import { strokesUnder, TwoFingerTap } from "@/lib/quiz/ink/gestures";
import { GLIDE_MS, glideAt, laidAlong } from "@/lib/quiz/ink/glide";
import { PEN_SETTINGS, PenModel } from "@/lib/quiz/ink/pen-model";
import { nextRoutingState, route, TapClassifier, type PointerKind } from "@/lib/quiz/ink/routing";
import { drawn, isWhole, mapShape, pullShape, shapeOf, type Shape } from "@/lib/quiz/ink/shapes";
import type { InkPoint, InkStroke } from "@/lib/quiz/ink/types";
import styles from "./ink.module.css";
import { createDomLayout, hitTest, paneBlock } from "./dom-anchors";
import { usePencil } from "./pencil-context";

const BASE_WIDTH = 2.5;
const ERASE_RADIUS = 12;
/** Draw a shape and hold still this long, and it is squared up (as in Notability). Nothing a student
 *  writes is ever changed without that hold. */
const HOLD_MS = 480;
/** A hand holding still still moves this much. */
const STILL_PX = 6;
let strokeSerial = Date.now();

type Live = {
  id: number;
  kind: PointerKind;
  points: InkPoint[];
  hit: ReturnType<typeof hitTest>;
  classifier: TapClassifier;
  /** Eraser: where every stroke lay when the eraser came down, and how far it has been read. */
  placed: { id: number; points: { x: number; y: number }[] }[];
  read: number;
  /** The ink, for the pen; the eraser has none. */
  model: PenModel | null;
  /** Where the pointer last came to rest. */
  still: { x: number; y: number };
  /** The shape it was squared up to, where the pointer was then, and the shape as it is pulled. */
  caught: { shape: Shape; from: InkPoint; now: Shape } | null;
};

const newModel = (at: InkPoint, kind: PointerKind, ms: number) =>
  new PenModel(PEN_SETTINGS[kind], at.x, at.y, ms, at.p);

/** The shape a stroke was squared up to, where it is on screen now. */
function shapeNow(s: InkStroke, layout: AnchorLayout): Shape | null {
  const place = s.shape && !s.keep ? placeOf(s, layout) : null;
  return place && s.shape ? mapShape(s.shape, place.move, place.scale) : null;
}

/** A shape's line: its corners stay sharp. */
function paintShape(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], color: string) {
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = BASE_WIDTH;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.stroke();
}

function widthAt(p: InkPoint): number {
  return p.p === undefined ? BASE_WIDTH : BASE_WIDTH * (0.6 + 0.8 * p.p);
}

function paint(
  ctx: CanvasRenderingContext2D,
  pts: { x: number; y: number }[],
  src: InkPoint[],
  color: string
) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, widthAt(src[0]) / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (!src.some((p) => p.p !== undefined)) {
    // a mouse or a finger: one even line, rounded through the midpoints of its samples, so a
    // quick curve never shows its corners
    ctx.lineWidth = BASE_WIDTH;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++)
      ctx.quadraticCurveTo(
        pts[i].x,
        pts[i].y,
        (pts[i].x + pts[i + 1].x) / 2,
        (pts[i].y + pts[i + 1].y) / 2
      );
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();
    return;
  }
  // a line whose width follows the pen: curves through the midpoints, each as wide as it was pressed
  let from = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const end = i === pts.length - 1;
    const to = end
      ? pts[i]
      : { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 };
    ctx.lineWidth = widthAt(src[i]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, to.x, to.y);
    ctx.stroke();
    from = to;
  }
}

export function InkLayer({ pane }: { pane: "passage" | "question" }) {
  const pencil = usePencil();
  const holder = useRef<HTMLDivElement>(null);
  const finished = useRef<HTMLCanvasElement>(null);
  const live = useRef<HTMLCanvasElement>(null);
  const current = useRef<Live | null>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const twoTap = useRef(new TwoFingerTap());
  /** Strokes the eraser has passed over in the drag still going: gone from sight at once, and
   *  taken out of the drawing as one step when the eraser lifts. */
  const hidden = useRef(new Set<number>());
  const ctxRef = useRef(pencil);
  ctxRef.current = pencil;
  const [tick, setTick] = useState(0);
  const [info, setInfo] = useState({ strokes: 0, first: "", lastPen: "" });

  const paneEl = () => holder.current?.parentElement as HTMLElement | null;
  const colour = (n: number) =>
    getComputedStyle(paneEl() ?? document.documentElement)
      .getPropertyValue(`--quiz-pen-${n}`)
      .trim() || "currentColor";

  // Size the canvases to the pane and redraw when anything reflows.
  useLayoutEffect(() => {
    const el = paneEl();
    if (!el) return;
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setTick((t) => t + 1));
    ro.observe(el);
    el.querySelectorAll("[data-ink-block],[data-ink-figure],[data-ink-choice]").forEach((b) =>
      ro.observe(b)
    );
    const onResize = () => setTick((t) => t + 1);
    window.addEventListener("resize", onResize);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, []);

  // Draw finished ink. `resize` also fits the canvases to the pane (which wipes them).
  const redraw = (resize: boolean) => {
    const el = paneEl();
    const canvas = finished.current;
    const top = live.current;
    const pencil = ctxRef.current;
    if (!el || !canvas || !top || !pencil) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const dpr = canvasScale(w, h, window.devicePixelRatio || 1);
    if (resize)
      for (const c of [canvas, top]) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
        c.style.width = `${w}px`;
        c.style.height = `${h}px`;
      }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const layout = createDomLayout(el);
    const o = el.getBoundingClientRect();
    let count = 0;
    let first = "";
    let lastPen = "";
    for (const s of pencil.ink.strokes) {
      if (hidden.current.has(s.id)) continue;
      const placed = toPane(s, layout);
      if (!placed) continue;
      const shape = shapeNow(s, layout);
      if (!count)
        first = `${(o.left + placed[0].x).toFixed(1)},${(o.top + placed[0].y).toFixed(1)}`;
      count++;
      lastPen = String(s.pen);
      if (shape) for (const line of drawn(shape)) paintShape(ctx, line, colour(s.pen));
      else paint(ctx, placed, s.points, colour(s.pen));
    }
    setInfo((old) =>
      old.strokes === count && old.first === first && old.lastPen === lastPen
        ? old
        : { strokes: count, first, lastPen }
    );
  };
  const redrawRef = useRef(redraw);
  redrawRef.current = redraw;
  useLayoutEffect(() => {
    hidden.current.clear();
    redraw(true);
  }, [pencil?.ink, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pointer handling lives on the pane so the content underneath keeps its own events.
  useEffect(() => {
    const found = paneEl();
    if (!found) return;
    const el: HTMLElement = found;
    const scroller = el.closest("[data-quiz-scroll]") as HTMLElement | null;
    const local = (e: PointerEvent): InkPoint => {
      const o = el.getBoundingClientRect();
      const p: InkPoint = { x: e.clientX - o.left, y: e.clientY - o.top };
      if (e.pointerType === "pen" && e.pressure > 0) p.p = e.pressure;
      return p;
    };
    const liveCtx = () => {
      const c = live.current!.getContext("2d")!;
      const dpr = canvasScale(el.offsetWidth, el.offsetHeight, window.devicePixelRatio || 1);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      return c;
    };
    const clearLive = () => {
      const c = live.current;
      c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    };
    /** The eraser itself: a soft ring where it is. */
    const ring = (pt: InkPoint) => {
      const c = liveCtx();
      clearLive();
      c.beginPath();
      c.arc(pt.x, pt.y, ERASE_RADIUS, 0, Math.PI * 2);
      c.fillStyle = colour(1);
      c.strokeStyle = colour(1);
      c.lineWidth = 1.5;
      c.globalAlpha = 0.14;
      c.fill();
      c.globalAlpha = 0.6;
      c.stroke();
      c.globalAlpha = 1;
    };
    /** Strokes under the eraser's newest stretch go out of sight straight away. */
    const eraseAlong = (s: Live) => {
      const path = s.points.slice(Math.max(0, s.read - 1));
      s.read = s.points.length;
      const left = s.placed.filter((x) => !hidden.current.has(x.id));
      const hit = strokesUnder(left, path, ERASE_RADIUS);
      if (!hit.length) return;
      for (const id of hit) hidden.current.add(id);
      redrawRef.current(false);
    };
    let holding: ReturnType<typeof setTimeout> | undefined;
    let settling = 0;
    const shapesHere = () => {
      const layout = createDomLayout(el);
      return (ctxRef.current?.ink.strokes ?? []).flatMap((x) => shapeNow(x, layout) ?? []);
    };
    const showShape = (shape: Shape) => {
      const c = liveCtx();
      clearLive();
      for (const line of drawn(shape)) paintShape(c, line, colour(ctxRef.current?.pen ?? 1));
    };
    /** The pointer is down and at rest: what was drawn is squared up, if it is a shape. */
    const catchShape = () => {
      const s = current.current;
      if (!s?.model || s.caught || !s.classifier.moved) return;
      const at = s.points[s.points.length - 1];
      const ink = s.model.lift(at.x, at.y);
      const shape = shapeOf(ink, shapesHere());
      if (!shape) return;
      s.caught = { shape, from: at, now: shape };
      const line = drawn(shape);
      const calm =
        typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (calm || line.length !== 1) return showShape(shape);
      const way = laidAlong(ink, line[0]);
      const start = performance.now();
      const step = () => {
        if (current.current !== s || s.caught?.now !== shape) return;
        const ms = performance.now() - start;
        if (ms >= GLIDE_MS) return showShape(shape);
        const c = liveCtx();
        clearLive();
        paintShape(c, glideAt(way, ms), colour(ctxRef.current?.pen ?? 1));
        settling = requestAnimationFrame(step);
      };
      step();
    };
    const waitForHold = () => {
      clearTimeout(holding);
      holding = setTimeout(catchShape, HOLD_MS);
    };
    const suppressNextClick = () => {
      const stop = (ev: Event) => {
        ev.stopPropagation();
        ev.preventDefault();
      };
      window.addEventListener("click", stop, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 0);
    };

    function down(e: PointerEvent) {
      const p = ctxRef.current;
      if (!p || (!e.isPrimary && e.pointerType !== "touch")) return;
      const kind = e.pointerType as PointerKind;
      if (kind === "touch") {
        touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        twoTap.current.down(e.pointerId, e.clientX, e.clientY, e.timeStamp);
      }
      if ((e.target as Element).closest("input, textarea, select, [contenteditable]")) return;
      const sample = {
        kind,
        id: e.pointerId,
        width: e.width,
        height: e.height,
        touchCount: kind === "touch" ? touches.current.size : 1,
      };
      p.routing.current = nextRoutingState(p.routing.current, sample);
      if (kind === "touch" && touches.current.size > 1) {
        // A second finger: this is a scroll (or a tap to undo), never a stroke.
        if (current.current) p.setDrawing(false);
        current.current = null;
        clearTimeout(holding);
        if (hidden.current.size) {
          hidden.current.clear();
          redrawRef.current(false);
        }
        clearLive();
        return;
      }
      if (route(p.routing.current, sample) !== "draw") return;
      if (kind !== "touch") e.preventDefault();
      // A captured mouse sends its click to the pane, never to the answer under it: a mouse is held
      // only once it draws, so a plain click on an answer still picks it.
      if (kind !== "mouse") el.setPointerCapture?.(e.pointerId);
      const classifier = new TapClassifier();
      classifier.down(e.clientX, e.clientY, e.timeStamp);
      const erasing = p.tool === "eraser";
      const layout = erasing ? createDomLayout(el) : null;
      current.current = {
        id: e.pointerId,
        kind,
        points: [local(e)],
        hit: hitTest(el, e.target as Element, e.clientX, e.clientY),
        classifier,
        placed: layout
          ? p.ink.strokes.flatMap((st) => {
              const shape = shapeNow(st, layout);
              if (shape) return drawn(shape).map((points) => ({ id: st.id, points }));
              const points = toPane(st, layout);
              return points ? [{ id: st.id, points }] : [];
            })
          : [],
        read: 0,
        model: erasing ? null : newModel(local(e), kind, e.timeStamp),
        still: { x: e.clientX, y: e.clientY },
        caught: null,
      };
      if (!erasing) waitForHold();
      if (erasing) {
        eraseAlong(current.current);
        ring(current.current.points[0]);
      }
      if (kind === "pen") p.routing.current = { ...p.routing.current, activePenId: e.pointerId };
      p.setDrawing(true);
    }

    function move(e: PointerEvent) {
      const p = ctxRef.current;
      if (!p) return;
      if (e.pointerType === "touch" && touches.current.has(e.pointerId)) {
        const prev = touches.current.get(e.pointerId)!;
        touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        twoTap.current.move(e.pointerId, e.clientX, e.clientY);
        if (touches.current.size > 1 && p.pencilOn && !p.routing.current.penSeen && scroller) {
          scroller.scrollTop -= (e.clientY - prev.y) / touches.current.size;
          return;
        }
      }
      const s = current.current;
      if (!s || s.id !== e.pointerId) {
        if (
          p.pencilOn &&
          p.tool === "eraser" &&
          e.pointerType !== "touch" &&
          e.buttons === 0 &&
          !current.current
        ) {
          // the eraser shows where it is before it comes down
          ring(local(e));
        } else if (e.pointerType === "pen" && e.buttons === 0 && !current.current) {
          // Pencil hover: preview where ink will land.
          const c = liveCtx();
          clearLive();
          const pt = local(e);
          c.fillStyle = colour(p.pen);
          c.globalAlpha = 0.5;
          c.beginPath();
          c.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
          c.fill();
          c.globalAlpha = 1;
        }
        return;
      }
      const events = e.getCoalescedEvents?.() ?? [e];
      // a pause at a corner: the drawing was not done, so it goes on as it was
      if (s.caught && !isWhole(s.caught.shape)) {
        const now = local(e);
        if (Math.hypot(now.x - s.caught.from.x, now.y - s.caught.from.y) < 2 * STILL_PX) return;
        s.caught = null;
        waitForHold();
      }
      for (const ev of events.length ? events : [e]) {
        const at = local(ev);
        s.points.push(at);
        if (!s.caught) s.model?.move(at.x, at.y, ev.timeStamp, at.p);
      }
      const kind = s.classifier.move(e.clientX, e.clientY);
      if (kind === "stroke" && s.kind === "mouse" && !el.hasPointerCapture?.(e.pointerId))
        el.setPointerCapture?.(e.pointerId);
      if (s.model && Math.hypot(e.clientX - s.still.x, e.clientY - s.still.y) > STILL_PX) {
        s.still = { x: e.clientX, y: e.clientY };
        if (!s.caught) waitForHold();
      }
      if (p.tool === "eraser") {
        // what the eraser touches goes as it passes, not when it lifts
        eraseAlong(s);
        ring(s.points[s.points.length - 1]);
      } else if (kind === "stroke") {
        const at = s.points[s.points.length - 1];
        if (s.caught) {
          // still down: a whole shape grows and shrinks with the pointer
          const { shape, from } = s.caught;
          if (Math.hypot(at.x - from.x, at.y - from.y) < STILL_PX) return;
          s.caught.now = pullShape(shape, from, at);
          showShape(s.caught.now);
        } else if (s.model) {
          const c = liveCtx();
          clearLive();
          const tip = (e.getPredictedEvents?.() ?? []).map(local).at(-1) ?? at;
          const pts = [...s.model.points, ...s.model.tail(tip.x, tip.y)];
          paint(c, pts, pts, colour(p.pen));
        }
      }
    }

    function up(e: PointerEvent) {
      touches.current.delete(e.pointerId);
      const p = ctxRef.current;
      if (e.pointerType === "touch") {
        if (e.type === "pointercancel") twoTap.current.cancel();
        // two fingers tapped together take back the last stroke
        else if (twoTap.current.up(e.pointerId, e.timeStamp) && p?.pencilOn) p.undo();
      }
      const s = current.current;
      if (!p || !s || s.id !== e.pointerId) return;
      current.current = null;
      clearTimeout(holding);
      cancelAnimationFrame(settling);
      clearLive();
      if (s.kind === "pen") p.routing.current = { ...p.routing.current, activePenId: null };
      p.setDrawing(false);
      if (p.tool === "eraser") {
        if (e.type !== "pointercancel") eraseAlong(s);
        const removed = p.ink.strokes.filter((x) => hidden.current.has(x.id));
        if (e.type === "pointercancel" || !removed.length) {
          hidden.current.clear();
          redrawRef.current(false);
          // a tap of the eraser on nothing is still a tap on what is underneath
          if (e.type === "pointercancel" || s.classifier.up(e.timeStamp) !== "tap") return;
        } else {
          suppressNextClick();
          if (s.kind !== "touch") ring(local(e));
          // one step: Undo puts back everything this pass of the eraser took
          p.apply({ kind: "erase", removed });
          return;
        }
      }
      const cancelled = e.type === "pointercancel";
      // The browser can take a finger's stroke over partway (a system swipe, a long press): what
      // was drawn by then stays. A cancelled press that had not moved yet is nothing.
      if (cancelled && !s.classifier.moved) return;
      if (!cancelled && s.classifier.up(e.timeStamp) === "tap") {
        // A tap activates what is underneath. Mouse and finger taps click natively.
        if (s.kind === "pen") {
          const target = document
            .elementFromPoint(e.clientX, e.clientY)
            ?.closest("button, [role=radio], a, label");
          (target as HTMLElement | null)?.click();
        }
        return;
      }
      if (!cancelled) suppressNextClick();
      if (p.tool === "eraser") return;
      const layout = createDomLayout(el);
      const end = cancelled ? s.points[s.points.length - 1] : local(e);
      const ink = s.model?.lift(end.x, end.y) ?? s.points;
      const points = simplifyStroke(capStroke(ink), 0.2);
      // whatever it began on, the stroke stays where it was drawn (at worst, on the pane itself)
      const anchored = toAnchored(s.hit, layout, points, { kind: "block", blockId: paneBlock(el) });
      strokeSerial = Math.max(strokeSerial + 1, ...p.ink.strokes.map((x) => x.id + 1));
      const f = s.caught && frameFor(anchored.anchor, layout);
      const shape =
        s.caught && f
          ? mapShape(
              s.caught.now,
              (q) => ({ x: (q.x - f.left) / f.sx, y: (q.y - f.top) / f.sy }),
              1 / f.sx
            )
          : undefined;
      p.apply({
        kind: "add",
        stroke: {
          id: strokeSerial,
          pen: p.pen,
          ...anchored,
          wide: el.offsetWidth,
          ...(shape && { shape }),
        },
      });
      if (p.allowPick) {
        const o = el.getBoundingClientRect();
        el.querySelectorAll("[data-ink-choice]").forEach((choice) => {
          const badge = choice.querySelector("[data-choice-badge]");
          if (!badge) return;
          const r = badge.getBoundingClientRect();
          const box = {
            left: r.left - o.left,
            top: r.top - o.top,
            width: r.width,
            height: r.height,
          };
          if (enclosedBadge(points, box)) p.offerPick(choice.getAttribute("data-ink-choice")!);
        });
      }
    }

    function touchStart(e: TouchEvent) {
      // Apple Pencil strokes never scroll. A palm that lands while the Pencil is writing does not
      // scroll the pane either (that would smear the stroke). Otherwise fingers scroll natively.
      const stylus = (t: Touch) => (t as Touch & { touchType?: string }).touchType === "stylus";
      // With the highlighter on, the Pencil selects words: the browser keeps the touch.
      if (ctxRef.current?.routing.current.highlighting) return;
      if (
        ctxRef.current?.routing.current.activePenId != null ||
        Array.from(e.touches).some(stylus) ||
        Array.from(e.changedTouches).some(stylus)
      )
        e.preventDefault();
    }

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    const leave = (e: PointerEvent) => e.pointerType !== "touch" && !current.current && clearLive();
    el.addEventListener("pointerleave", leave);
    el.addEventListener("touchstart", touchStart, { passive: false });
    return () => {
      clearTimeout(holding);
      cancelAnimationFrame(settling);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("touchstart", touchStart);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      ref={holder}
      className={styles.layer}
      aria-hidden="true"
      data-ink-layer={pane}
      data-strokes={info.strokes}
      data-first={info.first || undefined}
      data-last-pen={info.lastPen || undefined}
    >
      <canvas ref={finished} className={styles.canvas} />
      <canvas ref={live} className={styles.canvas} />
    </div>
  );
}
