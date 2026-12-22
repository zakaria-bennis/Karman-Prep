"use client";
// The left pane of a question split in two (pane-plan.ts): a reading question's passage and figure,
// or a math question's figure. A math question's words stay whole on the right, with the answers
// (founder, 2026-12-17: one block, never cut into setup and question).
import { figureLeadsText } from "@/lib/figures/figure-order";
import type { StudentQuizQuestion } from "@/types/quiz";
import { FigureSlot } from "./FigureSlot";
import type { PanePlan } from "./pane-plan";
import { StemText } from "./StemText";
import styles from "./quiz-shell.module.css";

export function LeadPane({
  q,
  plan,
  calculator,
}: {
  q: StudentQuizQuestion;
  plan: Extract<PanePlan, { kind: "lead" }>;
  calculator: boolean;
}) {
  const math = q.subject === "math";
  const figure = plan.figure && <FigureSlot q={q} calculator={math && calculator} />;
  const words = plan.text && (
    <div data-ink-block="lead" className={styles.stemRead}>
      <StemText text={q.question_text} part="lead" />
    </div>
  );
  return (
    <article>
      {figureLeadsText(q.subject) ? (
        <>
          {figure}
          {words}
        </>
      ) : (
        <>
          {words}
          {figure}
        </>
      )}
    </article>
  );
}
