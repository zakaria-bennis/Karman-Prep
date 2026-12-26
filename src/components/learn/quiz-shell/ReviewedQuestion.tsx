"use client";
// One finished question, whole, on a page of its own making (a test's report): the passage, the question,
// the choices as they were answered, and the explanation, all drawn by the quiz's own parts. The colors
// come from the page around it (reviewed.module.css).
import { modeFor } from "@/lib/quiz/mode";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { MathFractions } from "../math-fractions-context";
import { ExplainedProvider, useExplainedQuestion } from "./explain/explained";
import { MarkLayer } from "./explain/MarkLayer";
import { FigureSlot } from "./FigureSlot";
import { PassageBlock } from "./PassageBlock";
import { QuestionContent } from "./QuestionContent";
import styles from "./reviewed.module.css";

const mode = modeFor("review", { hasTutor: false });
const nothing = () => {};

export function ReviewedQuestion({
  q,
  number,
  review,
}: {
  q: StudentQuizQuestion;
  number: number;
  review: StudentQuizReview;
}) {
  const explained = useExplainedQuestion(q.id, q, review);
  const math = q.subject === "math";
  return (
    <MathFractions.Provider value={math}>
      <ExplainedProvider value={explained}>
        <div className={styles.reviewed} data-ink-pane="">
          {!math && <FigureSlot q={q} calculator={false} />}
          {!math && <PassageBlock q={q} />}
          <QuestionContent
            q={q}
            number={number}
            mode={mode}
            ws={undefined}
            review={review}
            bookmarked={false}
            headerAbove
            figureHere={math}
            hasCalculator={false}
            pickOffer={null}
            onAnswer={nothing}
            onCross={nothing}
            onToggleBookmark={nothing}
          />
          <MarkLayer />
        </div>
      </ExplainedProvider>
    </MathFractions.Provider>
  );
}
