"use client";
// The words a hint is about, highlighted on the question itself (never on a choice). Not like the student's
// marker: this one stands on a bright gold line and fades upward (founder's pick, 2026-12-25). It is drawn
// behind the words, and sweeps across them when the student can see them.
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { linesOf, rangesOf, type Box } from "@/components/learn/quiz-shell/explain/lit-places";
import styles from "./looks.module.css";

export type Spot = {
  in: "text" | "question";
  words: string;
  /** the drawn blank after them too */
  blank?: boolean;
};
type Place = { pane: HTMLElement; boxes: Box[] };

/** Where a spot's words stand in this pane, a box for each line they run over. */
function boxesIn(pane: HTMLElement, spot: Spot): Box[] {
  const boxes = linesOf(pane, rangesOf(pane, spot)).filter((b) => b.width > 7);
  const last = boxes.at(-1);
  const gap = spot.blank && pane.querySelector("[data-blank]")?.getBoundingClientRect();
  if (!gap || !last) return boxes;
  const o = pane.getBoundingClientRect();
  const [left, foot] = [gap.left - o.left, gap.bottom - o.top];
  // the blank can start a line of its own
  if (left > last.left && foot < last.top + last.height + 6)
    last.width = left + gap.width - last.left;
  else boxes.push({ left, top: foot - last.height + 2, width: gap.width, height: last.height });
  return boxes;
}

/** On a phone the words can be above the screen while the hint is read: they light when scrolled to. */
function whenSeen(el: HTMLElement | null) {
  if (!el) return;
  const watch = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      el.dataset.seen = "";
      watch.disconnect();
    },
    { threshold: 0.95 }
  );
  watch.observe(el);
  return () => watch.disconnect();
}

export function Focus({ spots }: { spots: Spot[] }) {
  const [places, setPlaces] = useState<Place[]>([]);
  useLayoutEffect(() => {
    const panes = [...document.querySelectorAll<HTMLElement>("[data-quiz-page] > *")];
    const look = () =>
      setPlaces(
        panes
          .map((pane) => ({ pane, boxes: spots.flatMap((spot) => boxesIn(pane, spot)) }))
          .filter((p) => p.boxes.length)
      );
    look();
    const watch = new ResizeObserver(look);
    panes.forEach((p) => watch.observe(p));
    return () => watch.disconnect();
  }, [spots]);

  return places.map(({ pane, boxes }, at) =>
    createPortal(
      <div key={at} className={styles.focus} data-hint-focus="" aria-hidden="true">
        {boxes.map((b, i) => (
          // the outer one is watched, the inner one drawn: a mark not yet swept in counts as unseen
          <i
            key={i}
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
      </div>,
      pane
    )
  );
}
