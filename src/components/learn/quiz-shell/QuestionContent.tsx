"use client";
import type { QuizMode } from "@/lib/quiz/mode";
import type { QuestionWorkspace } from "@/lib/quiz/workspace";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import MathText from "../MathText";
import shell from "./quiz-shell.module.css";
import { Choices } from "./Choices";
import { Explanation } from "./Explanation";
import { FigureSlot } from "./FigureSlot";
import { NumericEntry } from "./NumericEntry";
import { QuestionHeader } from "./QuestionHeader";
import { StemText } from "./StemText";
import { splitMathStem, unwrapMathProse } from "@/lib/quiz/stem-layout";

export type QuestionContentProps = {
  q: StudentQuizQuestion;
  number: number;
  mode: QuizMode;
  ws: QuestionWorkspace | undefined;
  review: StudentQuizReview | undefined;
  bookmarked: boolean;
  /** A wide layout: the bookmark is up in the bar, not in the question's header. */
  bookmarkInBar?: boolean;
  /** Draw the figure in the question pane (math); reading questions draw it with the passage. */
  figureHere: boolean;
  /** Split across two panes, the question pane shows only the question ("ask"); see pane-plan.ts. */
  stemPart?: "all" | "ask";
  hasCalculator: boolean;
  pickOffer: string | null;
  /** The explanation is shown beside the question instead (a miss on a wide screen). */
  explanationAside?: boolean;
  /** The admin-only "Generated" mark (the host checked the viewer is an admin). */
  generated?: boolean;
  onAnswer(value: string | null): void;
  onCross(letter: string): void;
  onToggleReview(): void;
  onToggleBookmark(): void;
};

export function QuestionContent(p: QuestionContentProps) {
  const { q, mode, ws, review } = p;
  const graded = mode.grading !== "end" && !!review;
  const locked = mode.grading === "locked" || graded;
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
      <QuestionHeader
        number={p.number}
        generated={p.generated ? q.id : undefined}
        mode={mode}
        markedForReview={!!ws?.markedForReview}
        bookmarked={p.bookmarked}
        bookmarkInBar={!!p.bookmarkInBar}
        onToggleReview={p.onToggleReview}
        onToggleBookmark={p.onToggleBookmark}
      />
      {p.figureHere && <FigureSlot q={q} calculator={p.hasCalculator} />}
      {q.subject === "math" ? (
        <MathStem q={q} part={p.stemPart ?? "all"} calculator={p.hasCalculator} />
      ) : (
        <div data-ink-block="stem" className={shell.stemRead}>
          <StemText text={q.question_text} part={p.stemPart ?? "all"} />
        </div>
      )}
      {q.answer_format === "numeric_entry" ? (
        <NumericEntry
          value={choiceState.answer ?? ""}
          onChange={(v) => p.onAnswer(v.trim() ? v : null)}
          locked={locked}
          verdict={graded ? (review!.isCorrect ? "correct" : "wrong") : null}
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
      {graded && review && !p.explanationAside && <Explanation q={q} review={review} />}
    </>
  );
}

/** A math question's words. In one pane, a setup long enough to split sits above the question
 *  with a gap between them (founder, 2026-12-09: "proper margin and line spacing between the
 *  question and the actual passage"); split across two panes, this is only the question. */
function MathStem({
  q,
  part,
  calculator,
}: {
  q: StudentQuizQuestion;
  part: "all" | "ask";
  calculator: boolean;
}) {
  const split = splitMathStem(q.question_text);
  const line = (text: string, before?: string) => (
    <MathText
      text={text}
      serializedFunctionLines
      equationLines
      calculator={calculator}
      partOf={split && before !== undefined ? { whole: split.whole, before } : undefined}
    />
  );
  if (part === "ask" || !split)
    return (
      <h2 data-ink-block="stem" className={shell.stem}>
        {part === "ask" && split
          ? line(split.ask, split.lead)
          : line(unwrapMathProse(q.question_text))}
      </h2>
    );
  return (
    <>
      <div data-ink-block="stem-setup" className={`${shell.stem} ${shell.stemSetup}`}>
        {line(split.lead, "")}
      </div>
      <h2 data-ink-block="stem" className={shell.stem}>
        {line(split.ask, split.lead)}
      </h2>
    </>
  );
}
