"use client";
// The pencil's surface for one pane (spec: Pencil). Strokes are stored against what they were
// drawn on (word, figure, choice) and placed again on every layout change.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { frameFor, toAnchored, toPane } from "@/lib/quiz/ink/anchor";
import { enclosedBadge } from "@/lib/quiz/ink/closed-stroke";
import { canvasScale, capStroke, simplifyStroke } from "@/lib/quiz/ink/document";
import { strokesUnder, TwoFingerTap } from "@/lib/quiz/ink/gestures";
import { nextRoutingState, route, TapClassifier, type PointerKind } from "@/lib/quiz/ink/routing";
import { dress, FIRST_EM, type Dressed, type Placed } from "@/lib/quiz/ink/tidy/dress";
import { Glide } from "@/lib/quiz/ink/tidy/glide";
import { mapShape, scratch, shapeOf, type Shape } from "@/lib/quiz/ink/tidy/shapes";
import type { InkPoint, InkStroke } from "@/lib/quiz/ink/types";
import styles from "./ink.module.css";
import { createDomLayout, hitTest, paneBlock } from "./dom-anchors";
import { usePencil } from "./pencil-context";

const BASE_WIDTH = 2.5;
const ERASE_RADIUS = 12;
/** How closely the ink follows each kind of pointer: a mouse shakes, so its ink trails a little and
 *  the shake never reaches the page. */
const FOLLOW: Record<PointerKind, number> = { mouse: 0.5, touch: 0.7, pen: 1 };
/** How long the pen rests before the letter in hand is cleaned up. */
const REST_MS = 520;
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
  /** Where the ink is while it follows the pointer. */
  hand: InkPoint;
};

/** Cleaned-up ink. A line, a triangle or an angle's mark is a few corners, and they stay sharp. */
function paintClean(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], color: string) {
  if (pts.length < 2 || pts.length > 6) return paint(ctx, pts, pts, color);
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = BASE_WIDTH;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.stroke();
}

/** A stroke where it is on screen now, with the shape it was squared up to. */
function placeStroke(s: InkStroke, layout: ReturnType<typeof createDomLayout>): Placed | null {
  const points = toPane(s, layout);
  if (!points) return null;
  const f = s.shape && frameFor(s.anchor, layout);
  const shape =
    s.shape && f
      ? mapShape(s.shape, (p) => ({ x: f.left + p.x * f.sx, y: f.top + p.y * f.sy }), f.sx)
      : undefined;
  return { id: s.id, points, shape, keep: s.keep };
}

const stillMotion = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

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
  for (let i = 1; i < pts.length; i++) {
    ctx.lineWidth = widthAt(src[i]);
    ctx.beginPath();
    ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
    ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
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
  const placedNow = useRef(new Map<number, Placed>());
  const dressed = useRef<Dressed | null>(null);
  const glide = useRef(new Glide());
  const frame = useRef(0);
  const em = useRef(FIRST_EM);
  /** The stroke just written: its letter waits for the pen to rest. */
  const inHand = useRef<number | null>(null);
  const restTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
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

  // Paint finished ink as it looks at this moment, and again until it has settled.
  const paintInk = () => {
    cancelAnimationFrame(frame.current);
    const canvas = finished.current;
    const el = paneEl();
    const ctx = canvas?.getContext("2d");
    const pencil = ctxRef.current;
    if (!canvas || !el || !ctx || !pencil) return;
    const dpr = canvasScale(el.offsetWidth, el.offsetHeight, window.devicePixelRatio || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, el.offsetWidth, el.offsetHeight);
    const now = performance.now();
    for (const s of pencil.ink.strokes) {
      const placed = placedNow.current.get(s.id);
      if (!placed || hidden.current.has(s.id)) continue;
      const paths = glide.current.now(s.id, now);
      // as drawn: a stylus's pressure shows
      if (paths[0] === placed.points) paint(ctx, placed.points, s.points, colour(s.pen));
      else for (const p of paths) if (p.length) paintClean(ctx, p, colour(s.pen));
    }
    if (glide.current.moving(now)) frame.current = requestAnimationFrame(paintInk);
  };

  // Work out where finished ink belongs. `resize` also fits the canvases to the pane (which wipes
  // them); `still` puts it there at once.
  const redraw = (resize: boolean, still = false) => {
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
    const layout = createDomLayout(el);
    const o = el.getBoundingClientRect();
    const placed = pencil.ink.strokes.flatMap((s) => placeStroke(s, layout) ?? []);
    placedNow.current = new Map(placed.map((s) => [s.id, s]));
    const writing = inHand.current;
    const held =
      writing !== null && pencil.look !== "written"
        ? dress(placed, pencil.look, em.current, new Set()).letterOf(writing)
        : [];
    const look = dress(placed, pencil.look, em.current, new Set(held));
    dressed.current = look;
    em.current = look.em;
    pencil.replaced.current[pane] = look.replaced;
    glide.current.aim(look.paths, performance.now(), still || stillMotion());
    paintInk();
    const seen = placed.filter((s) => !hidden.current.has(s.id));
    const count = seen.length;
    const first = seen[0]
      ? `${(o.left + seen[0].points[0].x).toFixed(1)},${(o.top + seen[0].points[0].y).toFixed(1)}`
      : "";
    const last = seen.at(-1);
    const lastPen = last ? String(pencil.ink.strokes.find((s) => s.id === last.id)?.pen) : "";
    setInfo((old) =>
      old.strokes === count && old.first === first && old.lastPen === lastPen
        ? old
        : { strokes: count, first, lastPen }
    );
  };
  const redrawRef = useRef(redraw);
  redrawRef.current = redraw;
  const paintRef = useRef(paintInk);
  paintRef.current = paintInk;
  const drawnTick = useRef(tick);
  useEffect(
    () => () => {
      clearTimeout(restTimer.current);
      cancelAnimationFrame(frame.current);
    },
    []
  );
  useLayoutEffect(() => {
    hidden.current.clear();
    // the page moved under the ink: it moves along at once
    const moved = drawnTick.current !== tick;
    drawnTick.current = tick;
    redraw(true, moved);
  }, [pencil?.ink, pencil?.look, tick]); // eslint-disable-line react-hooks/exhaustive-deps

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
      // a letter goes whole, however many strokes it took
      for (const id of hit)
        for (const part of dressed.current?.letterOf(id) ?? [id]) hidden.current.add(part);
      paintRef.current();
    };
    /** The pen has lifted: the letter in hand is cleaned up once it has rested. */
    const rest = () => {
      clearTimeout(restTimer.current);
      if (inHand.current === null) return;
      restTimer.current = setTimeout(() => {
        inHand.current = null;
        redrawRef.current(false);
      }, REST_MS);
    };
    /** What a scratching-out covers. */
    const scratched = (points: InkPoint[]): number[] => {
      if (!scratch(points)) return [];
      const xs = points.map((q) => q.x);
      const ys = points.map((q) => q.y);
      const [x0, x1] = [Math.min(...xs) - 6, Math.max(...xs) + 6];
      const [y0, y1] = [Math.min(...ys) - 6, Math.max(...ys) + 6];
      const ids = new Set<number>();
      for (const [id, paths] of dressed.current?.paths ?? []) {
        const all = paths.flat();
        const under = all.filter((q) => q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1);
        if (all.length && under.length > 0.55 * all.length)
          for (const part of dressed.current!.letterOf(id)) ids.add(part);
      }
      return [...ids];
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
      clearTimeout(restTimer.current);
      current.current = {
        id: e.pointerId,
        kind,
        points: [local(e)],
        hit: hitTest(el, e.target as Element, e.clientX, e.clientY),
        classifier,
        placed: erasing
          ? [...(dressed.current?.paths ?? [])].flatMap(([id, paths]) =>
              paths.filter((q) => q.length).map((points) => ({ id, points }))
            )
          : [],
        read: 0,
        hand: local(e),
      };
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
      const follow = p.look === "written" || p.tool === "eraser" ? 1 : FOLLOW[s.kind];
      for (const ev of events.length ? events : [e]) {
        const at = local(ev);
        s.hand = {
          ...at,
          x: s.hand.x + (at.x - s.hand.x) * follow,
          y: s.hand.y + (at.y - s.hand.y) * follow,
        };
        s.points.push(s.hand);
      }
      const kind = s.classifier.move(e.clientX, e.clientY);
      if (kind === "stroke" && s.kind === "mouse" && !el.hasPointerCapture?.(e.pointerId))
        el.setPointerCapture?.(e.pointerId);
      if (p.tool === "eraser") {
        // what the eraser touches goes as it passes, not when it lifts
        eraseAlong(s);
        ring(s.points[s.points.length - 1]);
      } else if (kind === "stroke") {
        const c = liveCtx();
        clearLive();
        const predicted = follow === 1 ? (e.getPredictedEvents?.() ?? []).map(local) : [];
        const pts = [...s.points, ...predicted];
        paint(c, pts, pts, colour(p.pen));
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
      clearLive();
      if (s.kind === "pen") p.routing.current = { ...p.routing.current, activePenId: null };
      p.setDrawing(false);
      rest();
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
      const clean = p.look !== "written";
      if (clean && !cancelled && s.kind !== "pen") s.points.push(local(e));
      const gone = clean ? scratched(s.points) : [];
      if (gone.length) {
        const ids = new Set(gone);
        p.apply({ kind: "erase", removed: p.ink.strokes.filter((x) => ids.has(x.id)) });
        return;
      }
      const drawnShapes = [...placedNow.current.values()].flatMap((x) =>
        x.shape && !x.keep ? [x.shape] : []
      );
      const meant: Shape | null = clean ? shapeOf(s.points, drawnShapes, em.current) : null;
      const points = simplifyStroke(capStroke(s.points));
      // whatever it began on, the stroke stays where it was drawn (at worst, on the pane itself)
      const anchored = toAnchored(s.hit, layout, points, { kind: "block", blockId: paneBlock(el) });
      strokeSerial = Math.max(strokeSerial + 1, ...p.ink.strokes.map((x) => x.id + 1));
      const f = meant && frameFor(anchored.anchor, layout);
      const shape =
        meant && f
          ? mapShape(
              meant,
              (q) => ({ x: (q.x - f.left) / f.sx, y: (q.y - f.top) / f.sy }),
              1 / f.sx
            )
          : undefined;
      inHand.current = shape ? null : strokeSerial;
      p.apply({
        kind: "add",
        stroke: { id: strokeSerial, pen: p.pen, ...anchored, ...(shape && { shape }) },
      });
      rest();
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
