"use client";
// The words the newest hint is about, highlighted on the question itself (never on a choice). Not like the
// student's marker: this one stands on a bright gold line and fades upward (founder's pick, 2026-12-25). It
// is drawn behind the words, and sweeps across them when the student can see them.
import { useLayoutEffect, useRef, useState } from "react";
import type { Spot } from "@/lib/hints/hints";
import type { StudentQuizQuestion } from "@/types/quiz";
import { linesOf, rangesOf, valueBoxes, type Box } from "../explain/lit-places";
import { whenMoved } from "../explain/when-moved";
import { useOpenHints } from "./use-hints";
import { boxOfStack, stacksIn, wholeMath } from "./whole-math";
import styles from "./hints.module.css";

function boxesOf(pane: HTMLElement, q: StudentQuizQuestion, spot: Spot): Box[] {
  if ("row" in spot) return valueBoxes(pane, q, spot);
  const ranges = rangesOf(pane, spot);
  const stacks = stacksIn(ranges).map((el) => boxOfStack(pane, el));
  return wholeMath(linesOf(pane, ranges), stacks);
}

/** On a phone the words can be above the screen while the hint is read: they light when scrolled to. */
function whenSeen(el: HTMLElement | null) {
  if (!el || el.dataset.seen !== undefined) return;
  if (typeof IntersectionObserver === "undefined") return void (el.dataset.seen = "");
  const watch = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      el.dataset.seen = "";
      watch.disconnect();
    },
    { threshold: 0.95 }
  );
  watch.observe(el);
}

export function HintMarks() {
  const hints = useOpenHints();
  const holder = useRef<HTMLDivElement>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const n = hints?.lit.n ?? 0;
  const spots = hints?.open[n - 1]?.spots;
  const q = hints?.q;
  useLayoutEffect(() => {
    const pane = holder.current?.parentElement;
    if (!pane || !q || !spots?.length) return setBoxes([]);
    const look = () =>
      setBoxes(spots.flatMap((s) => boxesOf(pane, q, s)).filter((b) => b.width > 7));
    look();
    return whenMoved(pane, holder.current, look);
  }, [q, spots]);

  return (
    <div
      ref={holder}
      className={styles.marks}
      data-hint-marks=""
      data-still={hints?.still || undefined}
      aria-hidden="true"
    >
      {boxes.map((b, i) => (
        // the outer one is watched, the inner one drawn: a mark not yet swept in counts as unseen
        <i
          key={`${n}-${i}`}
          ref={whenSeen}
          style={
            {
              left: b.left - 4,
              top: b.top - 2,
              width: b.width + 8,
              height: b.height + 4,
              "--late": `${i * 0.28}s`,
            } as React.CSSProperties
          }
        >
          <b />
        </i>
      ))}
    </div>
  );
}
