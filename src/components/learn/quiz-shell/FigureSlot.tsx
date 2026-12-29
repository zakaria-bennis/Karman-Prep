"use client";
import { useMemo, useRef } from "react";
import { drawnFigure, type QuestionFigure } from "@/lib/figures/question-figure";
import ChartFigure from "../ChartFigure";
import FigureFrame from "../FigureFrame";
import GeometryFigure from "../GeometryFigure";
import QuestionTable from "../QuestionTable";
import { useSpecParser } from "../figures/engine-loader";
import { ExplainedTable } from "../figures/explained-table";
import { useExplained } from "./explain/explained";
import { useShellMotion } from "./motion";
import styles from "./pane.module.css";
import { useFigureDraw } from "./use-figure-draw";

/** Where the figure engine draws: a figure_spec goes through FigureFrame's engine path (loaded
 * lazily), and the older figure fields keep their own components (spec: Figure contract). The quiz
 * and the Mistake Log draw figures here, every kind in the same box (pane.module.css `.figure`),
 * which sets its width, height and margins whatever the kind. */
export function FigureSlot({
  q,
  calculator,
  still = false,
}: {
  q: QuestionFigure;
  calculator: boolean;
  /** Whole at once: a glance at a question, not the question itself. */
  still?: boolean;
}) {
  const parse = useSpecParser(q);
  const drawn = useMemo(() => drawnFigure(q, parse), [q, parse]);
  // the figure draws itself in the first time the question is shown
  const box = useRef<HTMLDivElement>(null);
  const { reduced } = useShellMotion();
  const explained = !!useExplained();
  useFigureDraw(box, `${q.id}:figure`, reduced || still || !drawn);
  if (!drawn) return null;
  const figureId = `${q.id}:figure`;
  return (
    <div ref={box} className={styles.figure} data-ink-figure={figureId}>
      <ExplainedTable.Provider value={explained}>
        {drawn === "table" ? (
          <QuestionTable data={q.figure_table_data!} calculator={calculator} />
        ) : drawn === "chart" ? (
          <ChartFigure
            data={q.figure_chart_data!}
            subject={q.subject ?? null}
            alt={q.image_alt ?? undefined}
          />
        ) : drawn === "geometric" ? (
          <GeometryFigure data={q.figure_geometry_data!} />
        ) : (
          <FigureFrame
            spec={q.figure_spec}
            calculator={calculator}
            src={q.image_url}
            svg={q.figure_svg}
            alt={q.image_alt ?? "Question figure"}
            maxHeightClass="max-h-[28rem]"
          />
        )}
      </ExplainedTable.Provider>
    </div>
  );
}
