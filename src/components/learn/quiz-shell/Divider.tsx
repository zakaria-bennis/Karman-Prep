"use client";
import { motion, useMotionValue, animate } from "framer-motion";
import { useRef } from "react";
import styles from "./quiz-shell.module.css";
import { SPRING } from "./motion";

/** The left pane's share runs from a quarter to three quarters of the width, either way
 *  (founder, 2026-12-09: "from having 75% on the left and 25% on the right" and back). */
export const SPLIT_MIN = 0.25;
export const SPLIT_MAX = 0.75;
/** One arrow key press moves the line this far. */
export const SPLIT_STEP = 0.05;

export function clampSplit(fraction: number): number {
  if (!Number.isFinite(fraction)) return 0.5;
  return Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, fraction));
}

/** The split after a key press, or null for a key the divider does not use. */
export function splitForKey(fraction: number, key: string): number | null {
  if (key === "ArrowLeft") return clampSplit(fraction - SPLIT_STEP);
  if (key === "ArrowRight") return clampSplit(fraction + SPLIT_STEP);
  if (key === "Home") return SPLIT_MIN;
  if (key === "End") return SPLIT_MAX;
  return null;
}

/** The two panes' frame, found from the divider itself. A ref held by the question area broke
 *  dragging on live: when one question slid out and the next slid in, the leaving frame's ref
 *  cleanup set the shared ref to null, so every drag and key press after the first question
 *  measured nothing and the line stayed put (2026-12-09). */
function frameOf(el: Element): HTMLElement | null {
  return el.closest<HTMLElement>("[data-quiz-split-frame]");
}

/** The draggable line between the passage on the left and the question on the right (wide
 *  screens only: a narrower screen shows one pane); rubber-bands at its limits. Mouse, touch,
 *  pen and arrow keys all move it. */
export function Divider({
  fraction,
  onChange,
}: {
  fraction: number;
  onChange(next: number): void;
}) {
  const stretch = useMotionValue(0);
  const dragging = useRef(false);

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging.current) return;
    const frame = frameOf(e.currentTarget);
    if (!frame) return;
    const r = frame.getBoundingClientRect();
    if (r.width <= 0) return;
    const raw = (e.clientX - r.left) / r.width;
    const clamped = clampSplit(raw);
    stretch.set((raw - clamped) * r.width * 0.2);
    onChange(clamped);
  }
  function end(e: React.PointerEvent<HTMLDivElement>) {
    dragging.current = false;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
    animate(stretch, 0, SPRING);
  }
  return (
    <div
      role="separator"
      aria-label="Resize passage and question"
      aria-orientation="vertical"
      aria-valuenow={Math.round(fraction * 100)}
      aria-valuemin={SPLIT_MIN * 100}
      aria-valuemax={SPLIT_MAX * 100}
      tabIndex={0}
      data-quiz-divider
      className={styles.divider}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault(); // no text selection while dragging
        dragging.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // a pointer the browser no longer tracks: the drag still follows moves over the line
        }
      }}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={() => {
        dragging.current = false;
      }}
      onKeyDown={(e) => {
        const next = splitForKey(fraction, e.key);
        if (next === null) return;
        e.preventDefault();
        onChange(next);
      }}
    >
      <motion.span className={styles.dividerGrip} style={{ x: stretch }} />
    </div>
  );
}
