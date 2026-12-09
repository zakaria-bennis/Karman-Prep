"use client";
import { useMemo } from "react";
import { withRaisedPowers } from "@/lib/figures/figure-powers";
import { storedSpecTypes } from "@/lib/figures/engine/spec-types";
import FigureFrame from "../FigureFrame";
import styles from "./explanation.module.css";

/**
 * An explanation's own figure (quiz_questions.explanation_figure): the same data a question's
 * figure_spec holds, drawn by the same FigureFrame and figure engine, on the pane's own glass
 * with the screen's ink (figures/figure-glass.css). The quiz's explanation and the Mistake Log
 * both draw it here, under the title and above the words.
 *
 * Nothing is drawn, and no room is kept, without a figure whose every part names a known type;
 * a spec that then fails validation logs one error and draws nothing, as a figure_spec does.
 * A power typed with a caret in the figure's words is shown raised (figure-powers.ts).
 */
export function ExplanationFigure({ spec }: { spec: unknown }) {
  const shown = useMemo(() => withRaisedPowers(spec), [spec]);
  if (spec === null || spec === undefined || !storedSpecTypes(spec)) return null;
  return (
    <div className={styles.figure} data-explanation-figure="">
      <FigureFrame spec={shown} alt="Figure for the explanation" maxHeightClass="max-h-[22rem]" />
    </div>
  );
}
