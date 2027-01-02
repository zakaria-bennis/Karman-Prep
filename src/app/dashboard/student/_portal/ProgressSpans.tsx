"use client";

// The bar of spans over a Progress graph (ProgressGraph.tsx): the spans a student has history for,
// with a lens that glides to the one chosen. Apart from the graph so the graph alone loads no
// animation library.
import { motion } from "framer-motion";
import lib from "./library.module.css";
import styles from "./progress.module.css";
import { spansFor, type Span, type SpanKey } from "./ProgressGraph";
import { useStill } from "@/lib/painting/useStill";

/** The bar of spans, with a lens on the chosen one. `id` keeps one bar's lens apart from another's. */
export function Spans({
  id,
  history,
  all = true,
  skip = [],
  span,
  onPick,
}: {
  id: string;
  /** Whether all time is offered. */
  all?: boolean;
  /** Spans never offered here (a parent's practice line has no one-day span: a day is one point). */
  skip?: readonly SpanKey[];
  /** How many days of history there are: longer spans stay hidden until it reaches them. */
  history: number;
  span: Span;
  onPick: (key: SpanKey) => void;
}) {
  const still = useStill();
  const open = spansFor(history, all, skip);
  // one span is nothing to choose: on a first day it was one wide button that did nothing
  if (open.length < 2) return null;
  return (
    <div className={`${lib.filter} ${styles.spans}`} role="group" aria-label="Span of time">
      {open.map((s) => (
        <button
          key={s.key}
          type="button"
          aria-label={s.label}
          aria-pressed={span.key === s.key}
          onClick={() => {
            onPick(s.key);
          }}
        >
          {span.key === s.key && (
            <motion.span
              layoutId={id}
              className={lib.lens}
              // quick and with no swing past its place: it is there by the time the graph has changed
              transition={
                still ? { duration: 0 } : { type: "spring", stiffness: 1100, damping: 62 }
              }
            />
          )}
          {/* the short name is what is shown everywhere, so up to eight fit any pane; the full
              name is the button's label for a screen reader */}
          <span>{s.brief}</span>
        </button>
      ))}
    </div>
  );
}
