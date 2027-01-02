"use client";
import type { ReactNode } from "react";
import { mathInWords } from "@/lib/quiz/math-words";
import { hasTable } from "@/lib/figures/question-figure";
import { gradedNote, type Typed } from "@/lib/quiz/answer-box";
import type { QuizMode } from "@/lib/quiz/mode";
import type { QuestionWorkspace } from "@/lib/quiz/workspace";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import shell from "./quiz-shell.module.css";
import { Choices } from "./Choices";
import { Explanation } from "./Explanation";
import { useExplained } from "./explain/explained";
import { StagedFigure } from "./explain/StagedFigure";
import type { AskAbout } from "./explain/ask-state";
import type { WorkCheck } from "./work/work-state";
import { FigureSlot } from "./FigureSlot";
import { NumericEntry } from "./NumericEntry";
import { QuestionHeader } from "./QuestionHeader";
import { StemText } from "./StemText";
import { MathStem } from "./MathStem";

export type QuestionContentProps = {
  q: StudentQuizQuestion;
  number: number;
  mode: QuizMode;
  ws: QuestionWorkspace | undefined;
  review: StudentQuizReview | undefined;
  /** The answer is on its way: it cannot be changed. */
  sent?: boolean;
  bookmarked: boolean;
  /** A wide layout: the bookmark is up in the bar, not in the question's header. */
  bookmarkInBar?: boolean;
  /** The number is shown above the passage instead (one page, passage first). */
  headerAbove?: boolean;
  /** Draw the figure, and the one an explanation builds, in this pane; false where another pane has it. */
  figureHere: boolean;
  /** A reading question split across two panes shows only its question here ("ask"); see
   *  pane-plan.ts. A math question's words are always whole. */
  stemPart?: "all" | "ask";
  hasCalculator: boolean;
  pickOffer: string | null;
  /** The explanation is shown beside the question instead (a miss on a wide screen). */
  explanationAside?: boolean;
  /** Closes the explanation (Send to tutor, for a tutored student). */
  explanationFooter?: ReactNode;
  /** The hints opened so far, under the answers. */
  hints?: ReactNode;
  explanationAsk?: AskAbout;
  explanationWork?: WorkCheck;
  /** The student has missed a question like this one already. */
  missedBefore?: boolean;
  explanationAfter?: ReactNode;
  /** The admin-only "Generated" mark (the host checked the viewer is an admin). */
  generated?: boolean;
  /** What the quiz has to say about the typed answer, in the box itself. */
  typedNote?: string | null;
  onTyped?(typed: Typed): void;
  onAnswer(value: string | null): void;
  onCross(letter: string): void;
  onToggleBookmark(): void;
};

export function QuestionContent(p: QuestionContentProps) {
  const { q, mode, ws, review } = p;
  const graded = mode.grading !== "end" && !!review;
  const explained = useExplained();
  const staged = graded && !!explained?.guide.stages.length;
  const locked = mode.grading === "locked" || graded || !!p.sent;
  const choiceState = {
    // Once graded (or in review), the answer the server saved is the one shown.
    answer:
      graded || mode.grading === "locked"
        ? (review?.studentAnswer ?? ws?.answer ?? null)
        : (ws?.answer ?? null),
    crossedOut: ws?.crossedOut ?? [],
    correct: graded ? (review?.correct_answer ?? null) : null,
    locked,
  };
  return (
    <>
      {!p.headerAbove && (
        <QuestionHeader
          number={p.number}
          generated={p.generated ? q.id : undefined}
          mode={mode}
          bookmarked={p.bookmarked}
          bookmarkInBar={!!p.bookmarkInBar}
          onToggleBookmark={p.onToggleBookmark}
        />
      )}
      {p.figureHere && (!staged || hasTable(q)) && (
        <FigureSlot q={q} calculator={p.hasCalculator} />
      )}
      {q.subject === "math" ? (
        // a heading's name leaves typeset math out: "In the figure, . Which" (blind test, 2027-01-01)
        <h2
          data-ink-block="stem"
          className={shell.stem}
          aria-label={mathInWords(q.question_text) ?? undefined}
        >
          <MathStem text={q.question_text} calculator={p.hasCalculator} />
        </h2>
      ) : (
        <div data-ink-block="stem" data-ink-part={p.stemPart} className={shell.stemRead}>
          <StemText text={q.question_text} part={p.stemPart ?? "all"} />
        </div>
      )}
      {p.figureHere && staged && explained && (
        <StagedFigure
          stages={explained.guide.stages}
          stop={Math.max(0, explained.stop - 1)}
          words={explained.words}
        />
      )}
      {q.answer_format === "numeric_entry" ? (
        <NumericEntry
          key={q.id}
          value={choiceState.answer ?? ""}
          onChange={(v) => p.onAnswer(v.trim() ? v : null)}
          locked={locked}
          verdict={graded ? (review!.isCorrect ? "correct" : "wrong") : null}
          say={
            graded
              ? gradedNote(review!.studentAnswer ?? "", review!.correct_answer, !!review!.isCorrect)
              : p.typedNote
          }
          onTyped={p.onTyped}
        />
      ) : (
        <Choices
          q={q}
          state={choiceState}
          onPick={(letter) => p.onAnswer(letter)}
          onCross={p.onCross}
          pickOffer={p.pickOffer}
        />
      )}
      {p.hints}
      {graded && review && !p.explanationAside && (
        <Explanation
          q={q}
          review={review}
          ask={p.explanationAsk}
          work={p.explanationWork}
          twice={p.missedBefore}
          after={p.explanationAfter}
          footer={p.explanationFooter}
        />
      )}
    </>
  );
}
