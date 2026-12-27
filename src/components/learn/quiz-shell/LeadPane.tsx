"use client";
// The left pane of a question split in two (pane-plan.ts): a reading question's passage and figure,
// or a math question's figure. A math question's words stay whole on the right, with the answers
// (founder, 2026-12-17: one block, never cut into setup and question).
import { figureLeadsText } from "@/lib/figures/figure-order";
import { hasTable } from "@/lib/figures/question-figure";
import type { StudentQuizQuestion } from "@/types/quiz";
import { useExplained } from "./explain/explained";
import { StagedFigure } from "./explain/StagedFigure";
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
  const explained = useExplained();
  // an explanation that builds the figure builds it here, in place of the question's own: one figure,
  // never two, but a table stays
  const stages = explained?.guide.stages ?? [];
  const figure =
    plan.figure &&
    (explained && stages.length ? (
      <>
        {hasTable(q) && <FigureSlot q={q} calculator={math && calculator} />}
        <StagedFigure
          stages={stages}
          stop={Math.max(0, explained.stop - 1)}
          words={explained.words}
        />
      </>
    ) : (
      <FigureSlot q={q} calculator={math && calculator} />
    ));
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
