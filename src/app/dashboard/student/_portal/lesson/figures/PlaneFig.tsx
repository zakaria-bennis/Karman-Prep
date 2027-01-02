"use client";

// The coordinate plane (PlaneFigure): lines, parabolas, exponential curves, polynomials from their
// zeros, circles, points, segments, squares and shaded half-planes, drawn to scale in the window the lesson
// gives, one after another.
import { useId, type ReactElement } from "react";
import type { PlaneFigure, PlaneItem, Tone } from "@/lib/lessons/figures";
import type { Box, P } from "./geometryParts";
import { halfOf, placeLabels, type PlaneLabel } from "./planeLabels";
import s from "./figure.module.css";

/** The drawing's own size, so a handle laid over it lands on the same spot (steps/PlaneScene.tsx). */
export const W = 240;
export const H = 240;
export const PAD = 14;

function niceStep(range: number): number {
  const raw = range / 8;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

const tone = (t: Tone | undefined, fallback: Tone) => s[t ?? fallback];

/** `clear`: a handle may stand on an axis, so the axes' numbers keep out of its way (steps/PlaneScene.tsx). */
export function PlaneFig({ fig, clear = false }: { fig: PlaneFigure; clear?: boolean }) {
  const clip = useId().replace(/:/g, "");
  const [x0, x1] = fig.x ?? [-10, 10];
  const [y0, y1] = fig.y ?? [-10, 10];
  const X = (x: number) => PAD + ((x - x0) / (x1 - x0)) * (W - 2 * PAD);
  const Y = (y: number) => H - PAD - ((y - y0) / (y1 - y0)) * (H - 2 * PAD);
  const lo = y0 - (y1 - y0);
  const hi = y1 + (y1 - y0);
  const clamp = (y: number) => Math.min(hi, Math.max(lo, y));
  const f2 = (n: number) => n.toFixed(2);

  /** A curve y = g(x) across the window, as a path. */
  const curve = (g: (x: number) => number) => {
    const n = 160;
    let d = "";
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const y = g(x);
      if (!Number.isFinite(y)) continue;
      d += `${d ? "L" : "M"}${f2(X(x))} ${f2(Y(clamp(y)))}`;
    }
    return d;
  };

  /** The part of y = g(x) that shows, as points about 2 apart, however steep it is. */
  const seen = (g: (x: number) => number): P[] => {
    const ps: P[] = [];
    for (let i = 0; i <= 1600; i++) {
      const x = x0 + ((x1 - x0) * i) / 1600;
      const y = g(x);
      if (!(y >= y0 && y <= y1)) continue;
      const p: P = [X(x), Y(y)];
      const last = ps.at(-1);
      if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) >= 2) ps.push(p);
    }
    return ps;
  };
  /** The points of a straight piece, about 2 apart. */
  const between = (a: P, b: P): P[] => {
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
    return Array.from({ length: n + 1 }, (_, i) => [
      a[0] + ((b[0] - a[0]) * i) / n,
      a[1] + ((b[1] - a[1]) * i) / n,
    ]);
  };

  /** With a handle about, a steep line's label sits at its foot, past the axis: the handles stay above. */
  const lowEnd = (m: number, b: number): [number, number] => {
    const y = y0 + (y1 - y0) * 0.06;
    return [Math.max(X((y - b) / m) + 8, ax + 4), Y(y) + 8];
  };

  const step = niceStep(Math.max(x1 - x0, y1 - y0));
  const xs: number[] = [];
  for (let v = Math.ceil(x0 / step) * step; v <= x1 + 1e-9; v += step) xs.push(+v.toFixed(6));
  const ys: number[] = [];
  for (let v = Math.ceil(y0 / step) * step; v <= y1 + 1e-9; v += step) ys.push(+v.toFixed(6));
  const ax = x0 <= 0 && x1 >= 0 ? X(0) : X(x0);
  const ay = y0 <= 0 && y1 >= 0 ? Y(0) : Y(y0);

  const notes: ReactElement[] = [];
  const note = (k: number, x: number, y: number, anchor: "start" | "middle" | "end", t: string) => {
    const item = fig.draw[k];
    notes.push(
      <text
        key={`n${k}`}
        x={f2(x)}
        y={f2(y)}
        textAnchor={anchor}
        className={`${s.toneText} ${t}`}
        data-pop
        data-at={k + 1}
      >
        {"label" in item ? item.label : ""}
      </text>
    );
  };
  const waiting: (PlaneLabel & { t: string })[] = [];
  const strokes: { k: number; ps: P[] }[] = [];
  const dots: P[] = [];

  const items = fig.draw.map((item: PlaneItem, k) => {
    const at = k + 1;
    /** Takes a line's or a point's label. Under a handle the picture moves, and the label with it; in a
     *  still one it waits until everything is drawn (planeLabels.ts). */
    const label = (
      from: { dot?: P; along?: P[]; live?: P },
      text: string | undefined,
      t: string
    ) => {
      if (from.along) strokes.push({ k, ps: from.along });
      if (from.dot) dots.push(from.dot);
      if (!text) return null;
      if (!clear) {
        waiting.push({ k, text, t, dot: from.dot, along: from.along });
        return null;
      }
      const pos = from.live ?? from.dot;
      if (!pos) return null;
      const right = pos[0] > W * 0.55;
      note(
        k,
        Math.min(W - 2, Math.max(2, pos[0] + (right ? -6 : 6))),
        Math.min(H - PAD - 4, Math.max(PAD + 10, pos[1] - 8)),
        right ? "end" : "start",
        t
      );
      return null;
    };

    if ("shade" in item) {
      const [m, b] = item.shade;
      const g = (x: number) => m * x + b;
      const edge = item.side === "above" ? hi : lo;
      const d = `${curve(g)} L${f2(X(x1))} ${f2(Y(edge))} L${f2(X(x0))} ${f2(Y(edge))}Z`;
      const t = tone(item.tone, "blue");
      label({ along: seen(g) }, undefined, t);
      return (
        <g key={k}>
          <path d={d} className={`${s.area} ${t}`} data-pop data-at={at} />
          <path
            d={curve(g)}
            className={`${s.line} ${t} ${item.strict ? s.dashed : ""}`}
            data-draw
            data-at={at}
          />
        </g>
      );
    }
    if ("line" in item) {
      const [m, b] = item.line;
      const g = (x: number) => m * x + b;
      const t = tone(item.tone, "warm");
      return (
        <g key={k}>
          <path
            d={curve(g)}
            className={`${s.line} ${t} ${item.dashed ? s.dashed : ""}`}
            data-draw
            data-at={at}
          />
          {label({ along: seen(g), live: lowEnd(m, b) }, item.label, t)}
        </g>
      );
    }
    if ("vertical" in item) {
      const t = tone(item.tone, "warm");
      return (
        <g key={k}>
          <line
            x1={f2(X(item.vertical))}
            y1={f2(Y(y1))}
            x2={f2(X(item.vertical))}
            y2={f2(Y(y0))}
            className={`${s.line} ${t} ${item.dashed ? s.dashed : ""}`}
            data-draw
            data-at={at}
          />
          {label(
            {
              along: between([X(item.vertical), Y(y0)], [X(item.vertical), Y(y1)]),
              live: [X(item.vertical), Y(y1 - (y1 - y0) * 0.1)],
            },
            item.label,
            t
          )}
        </g>
      );
    }
    if ("parabola" in item || "exp" in item || "poly" in item) {
      const g =
        "parabola" in item
          ? (x: number) => item.parabola[0] * (x - item.parabola[1]) ** 2 + item.parabola[2]
          : "exp" in item
            ? (x: number) => item.exp[0] * item.exp[1] ** x
            : (x: number) => item.poly.reduce((p, z) => p * (x - z), item.a ?? 1);
      const t = tone(item.tone, "warm");
      return (
        <g key={k}>
          <path d={curve(g)} className={`${s.line} ${t}`} data-draw data-at={at} />
          {label({ along: seen(g) }, item.label, t)}
        </g>
      );
    }
    if ("circle" in item) {
      const [h, kk, r] = item.circle;
      const t = tone(item.tone, "warm");
      const rx = (r / (x1 - x0)) * (W - 2 * PAD);
      const ry = (r / (y1 - y0)) * (H - 2 * PAD);
      return (
        <g key={k}>
          <ellipse
            cx={f2(X(h))}
            cy={f2(Y(kk))}
            rx={f2(rx)}
            ry={f2(ry)}
            className={`${s.line} ${t}`}
            data-draw
            data-at={at}
          />
          {label(
            {
              along: Array.from({ length: 121 }, (_, i): P => {
                const a = (i / 60) * Math.PI + Math.PI / 4;
                return [X(h) + rx * Math.cos(a), Y(kk) - ry * Math.sin(a)];
              }),
              live: [X(h) + rx * 0.7, Y(kk) - ry * 0.7],
            },
            item.label,
            t
          )}
        </g>
      );
    }
    if ("square" in item) {
      const [x, y, side] = item.square;
      const t = tone(item.tone, "blue");
      const d = `M${f2(X(x))} ${f2(Y(y))}H${f2(X(x + side))}V${f2(Y(y + side))}H${f2(X(x))}Z`;
      const top: [P, P] = [
        [X(x), Y(y + side)],
        [X(x + side), Y(y + side)],
      ];
      return (
        <g key={k}>
          <path d={d} className={`${s.area} ${t}`} data-pop data-at={at} />
          <path d={d} className={`${s.line} ${t}`} data-draw data-at={at} />
          {label({ along: between(...top), live: top[0] }, item.label, t)}
        </g>
      );
    }
    if ("segment" in item) {
      const [ax1, ay1, ax2, ay2] = item.segment;
      const t = tone(item.tone, "gold");
      return (
        <g key={k}>
          <line
            x1={f2(X(ax1))}
            y1={f2(Y(ay1))}
            x2={f2(X(ax2))}
            y2={f2(Y(ay2))}
            className={`${s.line} ${t} ${item.solid ? "" : s.dashed}`}
            data-draw
            data-at={at}
          />
          {label(
            {
              along: between([X(ax1), Y(ay1)], [X(ax2), Y(ay2)]),
              live: [(X(ax1) + X(ax2)) / 2, (Y(ay1) + Y(ay2)) / 2],
            },
            item.label,
            t
          )}
        </g>
      );
    }
    const [px, py] = item.point;
    const t = tone(item.tone, "gold");
    return (
      <g key={k}>
        <circle
          cx={f2(X(px))}
          cy={f2(Y(py))}
          r={5}
          className={`${s.dot} ${t}`}
          data-pop
          data-at={at}
        />
        {label({ dot: [X(px), Y(py)] }, item.label, t)}
      </g>
    );
  });

  const numbered = (v: number) => v !== 0 && Math.abs(v) % (step * 2) < 1e-9;
  const tickX = clear ? ay + 21 : Math.min(ay + 14, H - 2);
  const tickY = clear ? ax - 13 : Math.max(ax - 5, 10);
  // the x-axis's name goes under its numbers when the axis runs along the bottom, clear of every line
  const under = !!fig.xLabel && !clear && ay > H - PAD - 4;
  const nameX = under ? H + 12 : Math.min(ay - 6, H - PAD - 4);
  let foot = under ? H + 16 : H;
  if (waiting.length) {
    const wide = (text: string | number) => 2 * halfOf(String(text)) * (12 / 14);
    const words: Box[] = [
      ...xs.filter(numbered).map((v): Box => {
        const w = wide(v) / 2;
        return [X(v) - w, tickX - 10, X(v) + w, tickX + 1];
      }),
      ...ys.filter(numbered).map((v): Box => [tickY - wide(v), Y(v) - 6, tickY, Y(v) + 5]),
    ];
    if (fig.xLabel) words.push([W - PAD - wide(fig.xLabel), nameX - 10, W - PAD, nameX + 3]);
    if (fig.yLabel) words.push([ax + 6, PAD, ax + 6 + wide(fig.yLabel), PAD + 13]);
    const edge: Box = [2, PAD - 2, W - 2, H - 2];
    for (const p of placeLabels(waiting, { strokes, dots, words, axes: { x: ax, y: ay }, edge })) {
      const l = waiting.find((w) => w.k === p.k)!;
      // an equation that fits nowhere in the picture stands under it, in its line's color
      if (p.crossed && l.along && l.text.includes("=")) {
        foot += 18;
        note(p.k, W / 2, foot - 4, "middle", l.t);
      } else note(p.k, p.at[0], p.at[1] + 5, "middle", l.t);
    }
  }

  return (
    <svg
      className={s.fig}
      viewBox={`0 0 ${W} ${foot}`}
      role="img"
      aria-label="A graph on the coordinate plane"
    >
      <defs>
        <clipPath id={clip}>
          <rect x={PAD} y={PAD} width={W - 2 * PAD} height={H - 2 * PAD} />
        </clipPath>
      </defs>
      {xs.map((v) => (
        <line key={`x${v}`} x1={f2(X(v))} y1={PAD} x2={f2(X(v))} y2={H - PAD} className={s.faint} />
      ))}
      {ys.map((v) => (
        <line key={`y${v}`} x1={PAD} y1={f2(Y(v))} x2={W - PAD} y2={f2(Y(v))} className={s.faint} />
      ))}
      <line x1={PAD} y1={f2(ay)} x2={W - PAD} y2={f2(ay)} className={s.thin} />
      <line x1={f2(ax)} y1={PAD} x2={f2(ax)} y2={H - PAD} className={s.thin} />
      {xs.filter(numbered).map((v) => (
        <text
          key={`tx${v}`}
          x={f2(X(v))}
          y={f2(tickX)}
          className={`${s.label} ${s.small}`}
          textAnchor="middle"
        >
          {v}
        </text>
      ))}
      {ys.filter(numbered).map((v) => (
        <text
          key={`ty${v}`}
          x={f2(tickY)}
          y={f2(Y(v) + 4)}
          className={`${s.label} ${s.small}`}
          textAnchor="end"
        >
          {v}
        </text>
      ))}
      {fig.xLabel && (
        <text x={W - PAD} y={f2(nameX)} className={`${s.label} ${s.small}`} textAnchor="end">
          {fig.xLabel}
        </text>
      )}
      {fig.yLabel && (
        <text x={f2(ax + 6)} y={PAD + 10} className={`${s.label} ${s.small}`}>
          {fig.yLabel}
        </text>
      )}
      <g clipPath={`url(#${clip})`}>{items}</g>
      {notes}
    </svg>
  );
}
