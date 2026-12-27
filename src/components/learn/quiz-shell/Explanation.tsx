"use client";
import type { ReactNode } from "react";
import type { ExplainedQuestion } from "@/lib/explanations/from-text";
import type { StudentQuizReview } from "@/types/quiz";
import MathText from "../MathText";
import { raisePowers } from "@/lib/quiz/tidy-math";
import { AskBar } from "./explain/AskBar";
import type { AskAbout } from "./explain/ask-state";
import { ExplainedProvider, useExplained, useExplainedQuestion } from "./explain/explained";
import { Panel } from "./explain/Panel";
import { ExplanationBody } from "./ExplanationBody";
import { ExplanationFigure } from "./ExplanationFigure";
import { YourWork } from "./work/YourWork";
import type { WorkCheck } from "./work/work-state";
import styles from "./pane.module.css";

/** What an explanation needs of its question: a quiz's, or the Mistake Log's. */
export type ExplanationQuestion = ExplainedQuestion & { id: string };

/** The explanation after grading (instant mode) or in review (locked mode). `beside` when it has a pane to
 *  itself next to the question; anywhere else it runs on under it. `action` is the second chance, after a
 *  miss; `after` is "Try one like it"; `footer` is Send to tutor. */
export function Explanation({
  q,
  review,
  beside = false,
  action,
  ask,
  work,
  twice = false,
  after,
  footer,
}: {
  q: ExplanationQuestion;
  review: StudentQuizReview;
  beside?: boolean;
  action?: ReactNode;
  ask?: AskAbout;
  /** "Check my work", when there is work to check. */
  work?: WorkCheck;
  /** This is their second miss on the same idea: the tutor speaks first. */
  twice?: boolean;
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
        <Panel
          key={q.id}
          flow={!beside}
          figure={
            explained?.guide.stages.length ? null : (
              <ExplanationFigure spec={review.explanation_figure} />
            )
          }
          action={action}
          work={work && <YourWork key={`work-${q.id}`} work={work} explained={!!explained} />}
          again={after}
          ask={
            ask && (
              <AskBar
                key={`ask-${q.id}`}
                about={ask}
                missed={!review.isCorrect}
                stuck={
                  twice && !review.isCorrect
                    ? (explained?.guide.steps ?? []).map((s) => s.lead ?? null)
                    : undefined
                }
              />
            )
          }
          footer={footer}
        >
          {!explained && <Plain q={q} review={review} />}
        </Panel>
      </section>
    </ExplainedProvider>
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
      <ExplanationFigure spec={review.explanation_figure} />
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
