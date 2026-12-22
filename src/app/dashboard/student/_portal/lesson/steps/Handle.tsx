"use client";

// The round handle on a moving picture: dragged with a finger or a mouse, or walked with the arrow keys.
// It follows the hand smoothly and settles on the nearest whole step when it is let go.
import { animate } from "framer-motion";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useSprings } from "./kit";
import s from "./scene.module.css";

/** A few numbers that a hand moves. `raw` is what is drawn; `at` is the same, on whole steps. */
export function useHeld(from: readonly number[], snap: (v: readonly number[]) => number[]) {
  const { still, slide } = useSprings();
  const [raw, setRaw] = useState<number[]>([...from]);
  const now = useRef(raw);
  now.current = raw;
  /** Where it is going: an arrow pressed again before it settles counts from there. */
  const goal = useRef<readonly number[]>(from);
  const run = useRef<{ stop(): void } | null>(null);
  useEffect(() => () => run.current?.stop(), []);
  const move = useCallback((v: number[]) => {
    run.current?.stop();
    goal.current = v;
    setRaw(v);
  }, []);
  /** Lets go: it settles on the nearest step, and the step is handed back. */
  const settle = useCallback(
    (v?: number[]) => {
      const start = now.current;
      const to = snap(v ?? start);
      goal.current = to;
      run.current?.stop();
      if (still) setRaw(to);
      else
        run.current = animate(0, 1, {
          ...slide,
          onUpdate: (t) => setRaw(start.map((a, i) => a + (to[i] - a) * t)),
          onComplete: () => setRaw(to),
        });
      return to;
    },
    [snap, still, slide]
  );
  const stand = useCallback(() => snap(goal.current), [snap]);
  return { raw, at: snap(raw), stand, move, settle };
}

/** The pointer on an SVG, in the SVG's own units. */
export function unitsOn(svg: RefObject<SVGSVGElement | null>, width: number, height: number) {
  return (e: { clientX: number; clientY: number }): [number, number] => {
    const box = svg.current?.getBoundingClientRect();
    if (!box || !box.width) return [0, 0];
    return [
      ((e.clientX - box.left) / box.width) * width,
      ((e.clientY - box.top) / box.height) * height,
    ];
  };
}

export function Handle({
  x,
  y,
  label,
  value,
  disabled,
  units,
  onMove,
  onEnd,
  onStep,
}: {
  x: number;
  y: number;
  label: string;
  /** What it stands at, for a screen reader. */
  value: string;
  disabled?: boolean;
  units(e: { clientX: number; clientY: number }): [number, number];
  onMove(x: number, y: number): void;
  onEnd(): void;
  /** One step by an arrow key: right and up are 1. */
  onStep(dx: -1 | 0 | 1, dy: -1 | 0 | 1): void;
}) {
  const held = useRef(false);
  const [down, setDown] = useState(false);
  return (
    <g
      className={s.handle}
      data-down={down || undefined}
      data-off={disabled || undefined}
      transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuenow={0}
      aria-valuetext={value}
      onPointerDown={(e) => {
        if (disabled) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.focus({ preventScroll: true });
        held.current = true;
        setDown(true);
      }}
      onPointerMove={(e) => held.current && onMove(...units(e))}
      onPointerUp={() => {
        if (!held.current) return;
        held.current = false;
        setDown(false);
        onEnd();
      }}
      onPointerCancel={() => {
        held.current = false;
        setDown(false);
        onEnd();
      }}
      onKeyDown={(e) => {
        const by: Record<string, [-1 | 0 | 1, -1 | 0 | 1]> = {
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
          ArrowUp: [0, 1],
          ArrowDown: [0, -1],
        };
        if (disabled || !by[e.key]) return;
        e.preventDefault();
        e.stopPropagation();
        onStep(...by[e.key]);
      }}
    >
      <circle r="21" className={s.reach} />
      <circle r="8.5" className={s.knob} />
    </g>
  );
}
