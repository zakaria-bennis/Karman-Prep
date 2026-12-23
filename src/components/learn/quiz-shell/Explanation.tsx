"use client";
import { useState, type ReactNode } from "react";
import type { ExplainedQuestion } from "@/lib/explanations/from-text";
import type { StudentQuizReview } from "@/types/quiz";
import MathText from "../MathText";
import { raisePowers } from "@/lib/quiz/tidy-math";
import { AskBar } from "./explain/AskBar";
import type { AskAbout } from "./explain/ask-state";
import { CalculatorWalk } from "./explain/CalculatorWalk";
import {
  ExplainedProvider,
  FOR_CALCULATOR,
  FOR_STEPS,
  useExplained,
  useExplainedQuestion,
  type Explained,
} from "./explain/explained";
import view from "./explain/explain.module.css";
import { ShortView } from "./explain/ShortView";
import { Walk } from "./explain/Walk";
import { ExplanationBody } from "./ExplanationBody";
import { ExplanationFigure } from "./ExplanationFigure";
import styles from "./pane.module.css";

/** What an explanation needs of its question: a quiz's, or the Mistake Log's. */
export type ExplanationQuestion = ExplainedQuestion & { id: string };

/** The explanation after grading (instant mode) or in review (locked mode): short, drawn for its type
 *  of question, with the full steps closed under it (founder, 2026-12-22). `action` sits at the top right
 *  (the second chance, after a miss). Under it come the ask bar, whatever the host puts `after` that,
 *  and the `footer` that closes it (Send to tutor). */
export function Explanation({
  q,
  review,
  action,
  ask,
  after,
  footer,
}: {
  q: ExplanationQuestion;
  review: StudentQuizReview;
  action?: ReactNode;
  ask?: AskAbout;
  after?: ReactNode;
  footer?: ReactNode;
}) {
  // the quiz screen shares its own with the passage and the choices; anywhere else this has its own
  const shared = useExplained();
  const own = useExplainedQuestion(q.id, q, review);
  const explained = shared ?? own;
  return (
    <ExplainedProvider value={explained}>
      <section aria-label="Explanation" className={styles.explanation} data-ink-block="explanation">
        {action ? (
          <div className={styles.explanationHead}>
            <h3 className={styles.explanationTitle}>Explanation</h3>
            {action}
          </div>
        ) : (
          <h3 className={styles.explanationTitle}>Explanation</h3>
        )}
        <div className={view.view}>
          <ExplanationFigure spec={review.explanation_figure} />
          {explained ? (
            <Drawn key={`view-${q.id}`} explained={explained} />
          ) : (
            <Plain q={q} review={review} />
          )}
          {ask && <AskBar key={`ask-${q.id}`} about={ask} missed={review.isCorrect === false} />}
          {after}
          {footer}
        </div>
      </section>
    </ExplainedProvider>
  );
}

/** The short view, the calculator when the answer is worked on it, and the full steps, closed. */
function Drawn({ explained }: { explained: Explained }) {
  const { view: v, open, setOpen, setStop } = explained;
  const [keys, setKeys] = useState({ open: false, stop: 0 });
  const walked = v.calculator.length > 0;
  return (
    <>
      {/* worked on the calculator, the lines worked by hand stay closed under it */}
      <ShortView short={walked ? { ...v.short, work: [] } : v.short} />
      {walked && (
        <CalculatorWalk lines={v.calculator} onStart={() => explained.raise(FOR_CALCULATOR)} />
      )}
      <div>
        {v.stops.length > 0 && (
          <Walk
            name={walked ? "By hand" : "Step by step"}
            stops={v.stops}
            words={v.words}
            open={open}
            stop={explained.stop ?? 0}
            onOpen={setOpen}
            onStop={setStop}
          />
        )}
        {!walked && v.calculatorStops.length > 0 && (
          <Walk
            name="On the calculator"
            stops={v.calculatorStops}
            open={keys.open}
            stop={keys.stop}
            onOpen={(o) => {
              setKeys((k) => ({ ...k, open: o }));
              if (o) explained.raise(FOR_STEPS);
            }}
            onStop={(stop) => setKeys((k) => ({ ...k, stop }))}
          />
        )}
      </div>
    </>
  );
}

/** An explanation whose text does not fall into parts: as it is written. */
function Plain({ q, review }: { q: ExplanationQuestion; review: StudentQuizReview }) {
  const perChoice = (review.explanation_per_choice ?? null) as Record<
    string,
    string | undefined
  > | null;
  return (
    <div>
      {review.explanation_text && <ExplanationBody q={q} text={review.explanation_text} />}
      {perChoice &&
        q.answer_format === "multiple_choice" &&
        ["A", "B", "C", "D"].map((letter) =>
          perChoice[letter] ? (
            <p key={letter} style={{ marginTop: 10 }}>
              <strong>{letter}. </strong>
              <MathText text={raisePowers(perChoice[letter]!)} />
            </p>
          ) : null
        )}
      {q.subject === "math" && review.desmos_strategy && (
        <div style={{ marginTop: 14 }}>
          <h4 className={styles.explanationTitle}>Calculator strategy</h4>
          <MathText text={review.desmos_strategy} className="block whitespace-pre-wrap" />
        </div>
      )}
    </div>
  );
}
