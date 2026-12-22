"use client";

// The moving pictures that are not on a plane: a slice of a circle, a bar filled by percent, dots with
// their mean and median, and the edge of an inequality.
import { useCallback, useMemo, useRef } from "react";
import type { Scene } from "@/lib/lessons/steps";
import { LessonText } from "../LessonText";
import { Handle, useHeld, unitsOn } from "./Handle";
import { frac, meanOf, medianOf, num, radiansOf } from "./numbers";
import s from "./scene.module.css";

type Of<K extends Scene["kind"]> = Extract<Scene, { kind: K }>;
type Props<K extends Scene["kind"]> = { scene: Of<K>; done: boolean; onRest(ok: boolean): void };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** One number on whole steps between two ends. */
function useOne(from: number, step: number, lo: number, hi: number) {
  const snap = useCallback(
    ([v]: readonly number[]) => [clamp(Math.round((v - lo) / step) * step + lo, lo, hi)],
    [step, lo, hi]
  );
  const start = useMemo(() => [from], [from]);
  return useHeld(start, snap);
}

const R = 92;
const C = 110;

export function SliceScene({ scene, done, onRest }: Props<"slice">) {
  const { raw, at, stand, move, settle } = useOne(
    scene.from,
    scene.step,
    scene.step,
    360 - scene.step
  );
  const svg = useRef<SVGSVGElement>(null);
  const units = unitsOn(svg, C * 2, C * 2);
  // the slice opens from straight up, clockwise, like a clock
  const on = (deg: number): [number, number] => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [C + R * Math.cos(a), C + R * Math.sin(a)];
  };
  const deg = raw[0];
  const [x, y] = on(deg);
  const rest = (v?: number[]) => onRest(settle(v)[0] === scene.to);
  const share = frac(at[0], 360);
  const lines = [
    scene.read === "share"
      ? `$\\frac{${num(at[0])}}{360} = ${share}$ of the circle`
      : `$${num(at[0])}^\\circ = ${radiansOf(at[0])}$`,
  ];
  if (scene.whole)
    lines.push(
      `$${share} \\cdot ${num(scene.whole.of)}${scene.whole.unit} = ${num((at[0] / 360) * scene.whole.of)}${scene.whole.unit}$`
    );
  return (
    <div className={s.scene} data-beside="wide">
      <svg
        ref={svg}
        viewBox={`0 0 ${C * 2} ${C * 2}`}
        className={s.round}
        aria-label="A slice of a circle"
      >
        <circle cx={C} cy={C} r={R} className={s.rim} />
        <path
          d={`M${C} ${C}L${C} ${C - R}A${R} ${R} 0 ${deg > 180 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}Z`}
          className={s.fill}
          data-good={done || undefined}
        />
        <circle cx={C} cy={C} r="3.5" className={s.pin} />
        <Handle
          x={x}
          y={y}
          label="The angle"
          value={`${num(at[0])} degrees`}
          disabled={done}
          units={units}
          onMove={(a, b) => {
            const d = (Math.atan2(b - C, a - C) * 180) / Math.PI + 90;
            const to = (d + 360) % 360;
            // it does not jump from nothing to a whole turn across the top
            if (Math.abs(to - deg) < 200) move([clamp(to, scene.step / 2, 360 - scene.step / 2)]);
          }}
          onEnd={() => rest()}
          onStep={(dx, dy) => rest([stand()[0] + (dx || dy) * scene.step])}
        />
      </svg>
      <div className={s.words}>
        {lines.map((l, i) => (
          <p key={i} className={s.read} data-good={done || undefined}>
            <LessonText text={l} display />
          </p>
        ))}
      </div>
    </div>
  );
}

const BW = 400;

export function BarScene({ scene, done, onRest }: Props<"bar">) {
  const { raw, at, stand, move, settle } = useOne(scene.from, scene.step, 0, 100);
  const svg = useRef<SVGSVGElement>(null);
  const units = unitsOn(svg, BW, 92);
  const X = (p: number) => 24 + (p / 100) * (BW - 48);
  const rest = (v?: number[]) => onRest(settle(v)[0] === scene.to);
  const unit = scene.unit ? ` ${scene.unit}` : "";
  return (
    <div className={s.scene}>
      <svg
        ref={svg}
        viewBox={`0 0 ${BW} 92`}
        className={s.wide}
        aria-label="A bar filled by percent"
      >
        <rect x={X(0)} y="22" width={X(100) - X(0)} height="34" rx="8" className={s.rim} />
        <rect
          x={X(0)}
          y="22"
          width={Math.max(0.01, X(raw[0]) - X(0))}
          height="34"
          rx="8"
          className={s.fill}
          data-good={done || undefined}
        />
        {[0, 25, 50, 75, 100].map((p) => (
          <text key={p} x={X(p)} y="80" className={s.tick}>
            {p}%
          </text>
        ))}
        <Handle
          x={X(raw[0])}
          y={39}
          label="The percent"
          value={`${num(at[0])} percent`}
          disabled={done}
          units={units}
          onMove={(a) => move([clamp(((a - 24) / (BW - 48)) * 100, 0, 100)])}
          onEnd={() => rest()}
          onStep={(dx, dy) => rest([stand()[0] + (dx || dy) * scene.step])}
        />
      </svg>
      <p className={s.read} data-good={done || undefined}>
        <LessonText
          text={`$${num(at[0])}\\%$ of $${num(scene.of)}$ is $${num(at[0] / 100)} \\cdot ${num(scene.of)} = ${num((at[0] / 100) * scene.of)}$${unit}`}
        />
      </p>
    </div>
  );
}

const NW = 400;

export function DotsScene({ scene, done, onRest }: Props<"dots">) {
  const [lo, hi] = scene.range;
  const { raw, at, stand, move, settle } = useOne(scene.values[scene.dot], 1, lo, hi);
  const svg = useRef<SVGSVGElement>(null);
  const units = unitsOn(svg, NW, 170);
  const X = (v: number) => 24 + ((v - lo) / (hi - lo)) * (NW - 48);
  const base = 108;
  const drawn = scene.values.map((v, i) => (i === scene.dot ? raw[0] : v));
  const real = scene.values.map((v, i) => (i === scene.dot ? at[0] : v));
  const mean = meanOf(drawn);
  const median = medianOf(drawn);
  // dots on the same number stand on each other
  const level = (i: number) =>
    scene.values.filter((v, k) => k < i && k !== scene.dot && v === scene.values[i]).length;
  const under = scene.values.filter((v, k) => k !== scene.dot && v === at[0]).length;
  const rest = (v?: number[]) => onRest(settle(v)[0] === scene.to);
  const ticks: number[] = [];
  const by = hi - lo > 14 ? 5 : hi - lo > 8 ? 2 : 1;
  for (let v = Math.ceil(lo / by) * by; v <= hi; v += by) ticks.push(v);
  return (
    <div className={s.scene}>
      <svg ref={svg} viewBox={`0 0 ${NW} 170`} className={s.wide} aria-label="A dot plot">
        <line x1={X(lo)} x2={X(hi)} y1={base + 10} y2={base + 10} className={s.axis} />
        {ticks.map((v) => (
          <text key={v} x={X(v)} y={base + 28} className={s.tick}>
            {v}
          </text>
        ))}
        {scene.values.map(
          (v, i) =>
            i !== scene.dot && (
              <circle key={i} cx={X(v)} cy={base - level(i) * 19} r="8" className={s.bead} />
            )
        )}
        <line x1={X(median)} x2={X(median)} y1="26" y2={base + 10} className={s.median} />
        <text x={X(median)} y="18" className={s.tag} data-tone="median">
          median {num(medianOf(real))}
        </text>
        <path d={`M${X(mean).toFixed(2)} ${base + 34}l9 14h-18z`} className={s.mean} />
        <text x={X(mean)} y={base + 62} className={s.tag} data-tone="mean">
          mean {num(meanOf(real), 1)}
        </text>
        <Handle
          x={X(raw[0])}
          y={base - under * 19}
          label="The dot"
          value={num(at[0])}
          disabled={done}
          units={units}
          onMove={(a) => move([clamp(lo + ((a - 24) / (NW - 48)) * (hi - lo), lo, hi)])}
          onEnd={() => rest()}
          onStep={(dx, dy) => rest([stand()[0] + (dx || dy)])}
        />
      </svg>
    </div>
  );
}

export function RayScene({ scene, done, onRest }: Props<"ray">) {
  const [lo, hi] = scene.range;
  const { raw, at, stand, move, settle } = useOne(scene.from, 1, lo, hi);
  const svg = useRef<SVGSVGElement>(null);
  const units = unitsOn(svg, NW, 92);
  const X = (v: number) => 24 + ((v - lo) / (hi - lo)) * (NW - 48);
  const rest = (v?: number[]) => onRest(settle(v)[0] === scene.to);
  const end = scene.dir === "right" ? NW - 6 : 6;
  const sign = { right: ["\\ge", ">"], left: ["\\le", "<"] }[scene.dir][scene.open ? 1 : 0];
  const arrow = scene.dir === "right" ? -10 : 10;
  const ticks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  return (
    <div className={s.scene}>
      <svg ref={svg} viewBox={`0 0 ${NW} 92`} className={s.wide} aria-label="A number line">
        <line x1="6" x2={NW - 6} y1="42" y2="42" className={s.axis} />
        {ticks.map((v) => (
          <g key={v}>
            <line x1={X(v)} x2={X(v)} y1="36" y2="48" className={s.axis} />
            <text x={X(v)} y="72" className={s.tick}>
              {v}
            </text>
          </g>
        ))}
        <path
          d={`M${X(raw[0]).toFixed(2)} 42H${end}M${end + arrow} 34L${end} 42L${end + arrow} 50`}
          className={s.ray}
          data-good={done || undefined}
        />
        <g data-open={scene.open || undefined} className={s.edge}>
          <Handle
            x={X(raw[0])}
            y={42}
            label="The edge"
            value={num(at[0])}
            disabled={done}
            units={units}
            onMove={(a) => move([clamp(lo + ((a - 24) / (NW - 48)) * (hi - lo), lo, hi)])}
            onEnd={() => rest()}
            onStep={(dx, dy) => rest([stand()[0] + (dx || dy)])}
          />
        </g>
      </svg>
      <p className={s.read} data-good={done || undefined}>
        <LessonText text={`$${scene.letter} ${sign} ${num(at[0])}$`} />
      </p>
    </div>
  );
}
