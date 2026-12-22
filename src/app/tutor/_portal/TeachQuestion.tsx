"use client";

// One of the student's missed questions, for the two of them to work through on a shared screen: as
// the quiz shows it, with no answer marked, until the tutor presses Show answer. Then the right
// choice, what the student had picked, and why.
import { ExplanationFigure } from "@/components/learn/quiz-shell/ExplanationFigure";
import { FigureSlot } from "@/components/learn/quiz-shell/FigureSlot";
import FigureChoices from "@/components/learn/figures/FigureChoices";
import MathText from "@/components/learn/MathText";
import QuestionTable from "@/components/learn/QuestionTable";
import { MathFractions } from "@/components/learn/math-fractions-context";
import { useDrawnChoices } from "@/app/dashboard/student/_portal/MistakeLogFigure";
import type { Asked } from "@/app/dashboard/student/_portal/mistakeLogData";
import mlog from "@/app/dashboard/student/_portal/mistakeLog.module.css";
import { raisePowers } from "@/lib/quiz/tidy-math";

export function TeachQuestion({
  q,
  first,
  shown,
}: {
  q: Asked;
  /** The student's first name. */
  first: string;
  /** The answer is out. */
  shown: boolean;
}) {
  const { sample } = q;
  const drawn = useDrawnChoices(sample.figure);
  // a math question looks as it does in the quiz: equations whole, division stacked
  const math = q.found.section === "Math";
  return (
    <MathFractions.Provider value={math}>
      {sample.figure && <FigureSlot q={sample.figure} calculator={false} />}
      <div className={mlog.prompt}>
        <MathText text={sample.prompt} serializedFunctionLines={math} equationLines={math} />
      </div>
      {sample.typed && shown && (
        <ol className={mlog.choices}>
          <li data-is={q.right ? "right" : "missed"}>
            <i>=</i>
            <span>{sample.typed.given || "No answer"}</span>
            <b>{first}&apos;s answer</b>
          </li>
          {!q.right && (
            <li data-is="right">
              <i>=</i>
              <span>{sample.typed.correct}</span>
              <b>Right answer</b>
            </li>
          )}
        </ol>
      )}
      {drawn.grid ? (
        <FigureChoices
          choices={drawn.choices}
          selected={shown ? (drawn.choices[q.picked]?.letter ?? null) : null}
          submitted={shown}
          correctLetter={shown ? drawn.choices[sample.answer]?.letter : undefined}
          serializedFunctionLines={sample.figure?.subject === "math"}
          className={mlog.figureChoices}
        />
      ) : (
        <ol className={mlog.choices} hidden={sample.choices.length === 0}>
          {sample.choices.map((choice, i) => {
            const mine = shown && i === q.picked;
            const answer = shown && i === sample.answer;
            const table = drawn.choices[i]?.choice_table_data;
            return (
              <li key={i} data-is={answer ? "right" : mine ? "missed" : undefined}>
                <i>{"ABCD"[i]}</i>
                <span>
                  {table ? (
                    <QuestionTable
                      data={table}
                      ariaLabel={`Choice ${"ABCD"[i]} table`}
                      className="my-1 w-auto max-w-full shadow-none"
                    />
                  ) : (
                    <MathText text={choice} serializedFunctionLines={math} />
                  )}
                </span>
                {(mine || answer) && <b>{mine ? `${first} picked this` : "Right answer"}</b>}
              </li>
            );
          })}
        </ol>
      )}
      {shown && (
        <div className={mlog.why}>
          <h3>Explanation</h3>
          <ExplanationFigure spec={sample.whyFigure} />
          <div>
            <MathText text={raisePowers(sample.why)} />
          </div>
        </div>
      )}
    </MathFractions.Provider>
  );
}
