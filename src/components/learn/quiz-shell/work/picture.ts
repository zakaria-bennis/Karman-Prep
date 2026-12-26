// The student's writing as one small picture for Karman's reader: black ink on white, the question's figure
// in gray when they wrote on it, and what they erased under a line of its own. Lines are drawn again from
// their points, so nothing else on the screen is in it. Browser only.
import { frameFor } from "@/lib/quiz/ink/anchor";
import type { InkStroke } from "@/lib/quiz/ink/types";
import type { QuestionWorkspace } from "@/lib/quiz/workspace";
import { createDomLayout } from "../dom-anchors";

type Pt = { x: number; y: number };
type Label = Pt & { text: string; size: number };
export type Drawn = { now: Pt[][]; erased: Pt[][]; figure: Pt[][]; labels: Label[] };

type Ink = Pick<QuestionWorkspace, "ink" | "undo" | "redo" | "undone">;

/** Every stroke that was taken away again: erased, cleared or undone. */
export function erasedOf({ ink, undo, redo, undone = [] }: Ink): InkStroke[] {
  const here = new Set(ink.strokes.map((s) => s.id));
  const gone = new Map<number, InkStroke>();
  const note = (s: InkStroke) => !here.has(s.id) && gone.set(s.id, s);
  undone.forEach(note);
  for (const op of undo) if (op.kind === "erase" || op.kind === "clear") op.removed.forEach(note);
  for (const op of redo) if (op.kind === "add") note(op.stroke);
  return [...gone.values()].sort((a, b) => a.id - b.id);
}

/** Where everything is on the screen now. A figure may have a pane of its own beside the question, and a mark
 *  is found only in the pane it was made in. */
export function drawnOn(panes: Iterable<HTMLElement>, ws: Ink): Drawn {
  const now = ws.ink.strokes;
  const erased = erasedOf(ws);
  const onFigure = [...now, ...erased].some((s) => s.anchor.kind === "figure");
  const all: Drawn = { now: [], erased: [], figure: [], labels: [] };
  for (const pane of panes) {
    const layout = createDomLayout(pane);
    const o = pane.getBoundingClientRect();
    const place = (strokes: InkStroke[]) =>
      strokes.flatMap((s) => {
        const f = frameFor(s.anchor, layout);
        const at = (p: Pt) => ({
          x: o.left + f!.left + p.x * f!.sx,
          y: o.top + f!.top + p.y * f!.sy,
        });
        return f ? [s.points.map(at)] : [];
      });
    all.now.push(...place(now));
    all.erased.push(...place(erased));
    if (!onFigure) continue;
    const { figure, labels } = figureIn(pane);
    all.figure.push(...figure);
    all.labels.push(...labels);
  }
  return all;
}

/** The figure's own lines and words, followed point by point: a copy of the drawing itself could not be
 *  read back from the canvas in every browser. */
function figureIn(pane: HTMLElement): Pick<Drawn, "figure" | "labels"> {
  const figure: Pt[][] = [];
  const labels: Label[] = [];
  for (const el of pane.querySelectorAll<SVGElement>("[data-ink-figure] svg *")) {
    // arrowheads and masks are kept aside to be used elsewhere: they are no part of the drawing
    if (el.closest("defs, marker, clipPath, mask")) continue;
    if (el instanceof SVGGeometryElement) {
      const m = el.getScreenCTM();
      const long = m ? el.getTotalLength() : 0;
      if (!m || !(long > 0) || getComputedStyle(el).visibility === "hidden") continue;
      const n = Math.min(120, Math.max(2, Math.ceil((long * Math.hypot(m.a, m.b)) / 6)));
      figure.push(
        Array.from({ length: n + 1 }, (_, i) => {
          const p = el.getPointAtLength((long * i) / n);
          return {
            x: m.a * p.x + m.c * p.y + m.e,
            y: m.b * p.x + m.d * p.y + m.f,
          };
        })
      );
    } else if (el instanceof SVGTextElement && el.textContent?.trim()) {
      const r = el.getBoundingClientRect();
      labels.push({
        x: r.left,
        y: r.bottom - r.height * 0.22,
        text: el.textContent.trim(),
        size: r.height * 0.8,
      });
    }
    if (figure.length > 400) break;
  }
  return { figure, labels };
}

const EDGE = 18;
const BAND = 34;
const WIDEST = 1100;
const TALLEST = 1400;

/** How the picture is laid out: its size, and how far each part is moved. Null when nothing is written. */
export function layoutOf(d: Drawn) {
  const boxOf = (all: Pt[][]) => {
    const p = all.flat();
    if (!p.length) return null;
    const [xs, ys] = [p.map((q) => q.x), p.map((q) => q.y)];
    const [x, y] = [xs.reduce((a, b) => Math.min(a, b)), ys.reduce((a, b) => Math.min(a, b))];
    return {
      x,
      y,
      w: xs.reduce((a, b) => Math.max(a, b)) - x,
      h: ys.reduce((a, b) => Math.max(a, b)) - y,
    };
  };
  const words = d.labels.map((t) => [
    { x: t.x, y: t.y - t.size },
    { x: t.x + t.size * 0.7 * t.text.length, y: t.y + t.size * 0.3 },
  ]);
  const top = d.now.length ? boxOf([...d.now, ...d.figure, ...words]) : null;
  const low = boxOf(d.erased);
  if (!top && !low) return null;
  const w = Math.max(top?.w ?? 0, low?.w ?? 0) + 2 * EDGE;
  const upper = top ? top.h + 2 * EDGE : 0;
  const h = upper + (low ? BAND + low.h + 2 * EDGE : 0);
  // small writing is read as easily at twice its size, and a whole page is made to fit
  const scale = Math.min(1.5, WIDEST / w, TALLEST / h);
  return { w, h, scale, top, low, upper };
}

export function pictureOf(d: Drawn): string | null {
  const l = layoutOf(d);
  if (!l) return null;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(l.w * l.scale);
  canvas.height = Math.ceil(l.h * l.scale);
  const c = canvas.getContext("2d");
  if (!c) return null;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.scale(l.scale, l.scale);
  c.lineCap = c.lineJoin = "round";
  const lines = (all: Pt[][], dx: number, dy: number, color: string, wide: number) => {
    c.strokeStyle = color;
    c.lineWidth = wide;
    for (const s of all) {
      c.beginPath();
      s.forEach((p, i) => (i ? c.lineTo(p.x + dx, p.y + dy) : c.moveTo(p.x + dx, p.y + dy)));
      if (s.length === 1) c.lineTo(s[0].x + dx + 0.1, s[0].y + dy);
      c.stroke();
    }
  };
  if (l.top) {
    const [dx, dy] = [EDGE - l.top.x, EDGE - l.top.y];
    lines(d.figure, dx, dy, "#a3a3a3", 1.5);
    c.fillStyle = "#777";
    for (const t of d.labels) {
      c.font = `${Math.max(12, t.size)}px sans-serif`;
      c.fillText(t.text, t.x + dx, t.y + dy);
    }
    lines(d.now, dx, dy, "#000", 2.6);
  }
  if (l.low) {
    c.fillStyle = "#000";
    c.fillRect(0, l.upper, l.w, 1.5);
    c.font = "600 18px sans-serif";
    c.fillText("ERASED", EDGE, l.upper + 24);
    lines(d.erased, EDGE - l.low.x, l.upper + BAND + EDGE - l.low.y, "#000", 2.6);
  }
  return canvas.toDataURL("image/png");
}
