"use client";
import { motion, useMotionValue, animate } from "framer-motion";
import { useRef } from "react";
import styles from "./quiz-shell.module.css";
import { SPRING } from "./motion";

/** Clamp a split so each pane keeps at least `minPx`. */
export function clampSplit(fraction: number, sizePx: number, minPx: number): number {
  if (sizePx <= 2 * minPx) return 0.5;
  return Math.min(1 - minPx / sizePx, Math.max(minPx / sizePx, fraction));
}

/** The draggable line between the passage on the left and the question on the right (wide
 *  screens only: a narrower screen shows one pane); rubber-bands at its limits. */
export function Divider({
  fraction,
  minPx,
  frame,
  onChange,
}: {
  fraction: number;
  minPx: number;
  frame: React.RefObject<HTMLDivElement | null>;
  onChange(next: number): void;
}) {
  const stretch = useMotionValue(0);
  const dragging = useRef(false);

  function size() {
    return frame.current?.getBoundingClientRect().width ?? 1;
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!dragging.current || !frame.current) return;
    const r = frame.current.getBoundingClientRect();
    const total = r.width;
    const raw = (e.clientX - r.left) / total;
    const clamped = clampSplit(raw, total, minPx);
    stretch.set((raw - clamped) * total * 0.2);
    onChange(clamped);
  }
  function end() {
    dragging.current = false;
    animate(stretch, 0, SPRING);
  }
  return (
    <div
      role="separator"
      aria-label="Resize passage and question"
      aria-orientation="vertical"
      aria-valuenow={Math.round(fraction * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      tabIndex={0}
      className={styles.divider}
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={(e) => {
        const step = 0.04;
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        onChange(clampSplit(fraction + (e.key === "ArrowRight" ? step : -step), size(), minPx));
      }}
    >
      <motion.span className={styles.dividerGrip} style={{ x: stretch }} />
    </div>
  );
}
