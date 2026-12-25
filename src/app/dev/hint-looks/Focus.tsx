"use client";
// The words a hint is about, marked on the question itself (never on a choice): a light that runs round
// them, or a gold pen that circles them. Drawn behind the words; the question's own page is not changed.
import { useId, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { linesOf, rangesOf } from "@/components/learn/quiz-shell/explain/lit-places";
import { penLoop, roundPath, shapesOf } from "./shape";
import styles from "./looks.module.css";

export type Spot = {
  in: "text" | "question";
  words: string;
  /** the drawn blank after them too */ blank?: boolean;
};
export type Mark = "light" | "pen";
type Place = { pane: HTMLElement; shapes: ReturnType<typeof shapesOf> };

/** The light's tail: long and faint first, short and bright last, all with one head. */
const TAIL = [
  [26, 0.16],
  [20, 0.22],
  [14, 0.34],
  [8, 0.6],
  [3.5, 1],
] as const;

export function Focus({ spots, mark }: { spots: Spot[]; mark: Mark }) {
  const [places, setPlaces] = useState<Place[]>([]);
  const id = useId().replace(/\W/g, "");
  useLayoutEffect(() => {
    const look = () => {
      const found = new Map<HTMLElement, Place["shapes"]>();
      for (const pane of document.querySelectorAll<HTMLElement>("[data-quiz-page] > *"))
        for (const spot of spots) {
          const ranges = rangesOf(pane, spot);
          if (!ranges.length) continue;
          const boxes = linesOf(pane, ranges).filter((b) => b.width > 7);
          const o = pane.getBoundingClientRect();
          const gap = spot.blank && pane.querySelector("[data-blank]")?.getBoundingClientRect();
          const last = boxes.at(-1);
          if (gap && last) {
            const [left, foot] = [gap.left - o.left, gap.bottom - o.top];
            // the blank can start a line of its own
            if (left > last.left && foot < last.top + last.height + 6)
              last.width = left + gap.width - last.left;
            else
              boxes.push({
                left,
                top: foot - last.height + 2,
                width: gap.width,
                height: last.height,
              });
          }
          found.set(pane, [...(found.get(pane) ?? []), ...shapesOf(boxes)]);
        }
      setPlaces([...found].map(([pane, shapes]) => ({ pane, shapes })));
    };
    look();
    const watch = new ResizeObserver(look);
    document.querySelectorAll("[data-quiz-page] > *").forEach((p) => watch.observe(p));
    return () => watch.disconnect();
  }, [spots]);

  return places.map(({ pane, shapes }, at) =>
    createPortal(
      <svg
        key={`${at}-${spots[0].words}`}
        data-hint-focus=""
        className={styles.focus}
        aria-hidden="true"
      >
        {shapes.map((shape, i) => {
          if (mark === "pen") {
            const { ink, along } = penLoop(shape, i * 2.1 + 0.7);
            return (
              <g key={i} style={{ "--late": `${0.15 + i * 0.5}s` } as React.CSSProperties}>
                <mask
                  id={`${id}-${at}-${i}`}
                  maskUnits="userSpaceOnUse"
                  x="-20"
                  y="-20"
                  width="120%"
                  height="120%"
                >
                  <path className={styles.reveal} d={along} pathLength={100} />
                </mask>
                <path className={styles.pen} d={ink} mask={`url(#${id}-${at}-${i})`} />
              </g>
            );
          }
          const d = roundPath(shape);
          return (
            <g key={i}>
              <path className={styles.rest} d={d} pathLength={100} />
              <g className={styles.run}>
                {TAIL.map(([long, bright]) => (
                  <path
                    key={long}
                    d={d}
                    pathLength={100}
                    strokeDasharray={`${long} ${100 - long}`}
                    style={{ "--long": long, opacity: bright } as React.CSSProperties}
                  />
                ))}
              </g>
            </g>
          );
        })}
      </svg>,
      pane
    )
  );
}
