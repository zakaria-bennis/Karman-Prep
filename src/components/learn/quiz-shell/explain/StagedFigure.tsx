"use client";
// An explanation's own figure, in stages (guide-schema.ts), where the question's figure stands: drawn up to
// the step in hand. Each stage is a whole figure in the same frame. They lie one on another
// and the next comes up over the last, so only what is new is seen to arrive.
import { useRef } from "react";
import type { Guide } from "@/lib/explanations/guide";
import { stageFor } from "@/lib/explanations/stage-for";
import { ExplanationFigure } from "../ExplanationFigure";
import styles from "./explain.module.css";
import { useCloseCrop } from "./use-close-crop";

export function StagedFigure({
  stages,
  stop = null,
  words,
}: {
  stages: Guide["stages"];
  /** The step in hand; null shows the finished figure. */
  stop?: number | null;
  /** What is read before the steps: the drawing that shows what it speaks of (stage-for.ts). */
  words?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  useCloseCrop(box, stages.length);
  const at = stageFor(stages, stop, words);
  return (
    <div ref={box} className={styles.stages} data-stage={stop === null ? undefined : at + 1}>
      {stages.map((s, i) => (
        <div key={i} data-on={i === at || undefined} aria-hidden={i !== at || undefined}>
          <ExplanationFigure spec={s.figure} />
        </div>
      ))}
    </div>
  );
}
