"use client";
// One question, as the students saw it: its figure and words, each choice with who picked it, the right
// one marked, and why it is right. On the homework's own page the picks are names; where the question is
// opened to teach with, they are counts; on the board there are none, and the answer waits.
import type { ReactNode } from "react";
import FigureChoices from "@/components/learn/figures/FigureChoices";
import MathText from "@/components/learn/MathText";
import { MathFractions } from "@/components/learn/math-fractions-context";
import QuestionTable from "@/components/learn/QuestionTable";
import { ExplanationBody } from "@/components/learn/quiz-shell/ExplanationBody";
import { ExplanationFigure } from "@/components/learn/quiz-shell/ExplanationFigure";
import { FigureSlot } from "@/components/learn/quiz-shell/FigureSlot";
import { useDrawnChoices } from "@/app/dashboard/student/_portal/MistakeLogFigure";
import { wordsOf } from "@/app/dashboard/student/_portal/mistakeLogData";
import type { ReviewQuestion } from "@/lib/school/review";
import type { AnswerLetter } from "@/types/quiz";
import r from "./review.module.css";

const LETTERS = "ABCDEFGH";

function Names({ who }: { who: readonly string[] }) {
  if (!who.length) return null;
  return <span className={r.names}>{who.join(", ")}</span>;
}

const students = (n: number) => `${n} ${n === 1 ? "student" : "students"}`;

export function Question({
  q,
  nameOf,
  same = null,
  asking = false,
  board = false,
  children,
}: {
  q: ReviewQuestion;
  /** Each student's name by seat; without it the picks are counted, not named. */
  nameOf?: ReadonlyMap<string, string>;
  /** The wrong answer many gave: a choice, from 0, or what they typed. */
  same?: { picked: number; given: string } | null;
  /** Nothing gives the answer away: no right choice, no picks, no reason. */
  asking?: boolean;
  /** On the board, where the teacher says why. */
  board?: boolean;
  /** What can be done with it, before the reason. */
  children?: ReactNode;
}) {
  const { sample, math } = q;
  const drawn = useDrawnChoices(sample.figure);
  const who = (pick: (m: ReviewQuestion["missed"][number]) => boolean): string[] => {
    const them = asking ? [] : q.missed.filter(pick);
    if (nameOf) return them.map((m) => nameOf.get(m.seatId) ?? "A student");
    return them.length ? [students(them.length)] : [];
  };
  const right = q.asked - q.missed.length;
  /** Beside the right one: that it is, in words, and how many had it where nobody is named. */
  const correct = ["Right answer", ...(right > 0 && !nameOf ? [students(right)] : [])];
  /** Beside a choice: who picked it. */
  const beside = (i: number): string[] =>
    asking || i !== sample.answer ? who((m) => m.picked === i) : correct;
  // typed answers: each wrong one with who typed it
  const typed = [...new Set(q.missed.map((m) => m.given.trim()))];
  return (
    <MathFractions.Provider value={math}>
      <div className={`figure-glass ${r.body}`}>
        {sample.figure && <FigureSlot q={sample.figure} calculator={false} />}
        <div className={r.prompt}>
          <MathText text={wordsOf(sample)} serializedFunctionLines={math} equationLines={math} />
        </div>
        {sample.typed ? (
          <ol className={r.choices}>
            <li data-right={!asking || undefined}>
              <i>=</i>
              <span>{asking ? "Students type the answer" : sample.typed.correct}</span>
              {!asking && <Names who={correct} />}
            </li>
            {(asking ? [] : typed).map((given) => (
              <li key={given} data-same={given === same?.given || undefined}>
                <i>=</i>
                <span>{given || "No answer"}</span>
                <Names who={who((m) => m.given.trim() === given)} />
              </li>
            ))}
          </ol>
        ) : drawn.grid ? (
          <>
            <FigureChoices
              choices={drawn.choices}
              selected={null}
              submitted={!asking}
              correctLetter={asking ? undefined : drawn.choices[sample.answer]?.letter}
              serializedFunctionLines={math}
              className={r.figures}
            />
            <ul className={r.picks}>
              {drawn.choices.map((c, i) => {
                const names = beside(i);
                return names.length ? (
                  <li key={c.letter}>
                    <b>{c.letter}</b>
                    <Names who={names} />
                  </li>
                ) : null;
              })}
            </ul>
          </>
        ) : (
          <ol className={r.choices}>
            {sample.choices.map((choice, i) => {
              const table = drawn.choices[i]?.choice_table_data;
              return (
                <li
                  key={i}
                  data-right={(!asking && i === sample.answer) || undefined}
                  data-same={i === same?.picked || undefined}
                >
                  <i>{LETTERS[i]}</i>
                  <span>
                    {table ? (
                      <QuestionTable
                        data={table}
                        ariaLabel={`Choice ${LETTERS[i]} table`}
                        className="my-1 w-auto max-w-full shadow-none"
                      />
                    ) : (
                      <MathText text={choice} serializedFunctionLines={math} />
                    )}
                  </span>
                  <Names who={beside(i)} />
                </li>
              );
            })}
          </ol>
        )}
        {children}
        {sample.why && !asking && !board && (
          <div className={r.why}>
            <ExplanationFigure spec={sample.whyFigure} />
            <ExplanationBody
              q={{
                answer_choices: sample.choices.map((choice, i) => ({
                  id: LETTERS[i],
                  question_id: q.id,
                  letter: LETTERS[i] as AnswerLetter,
                  choice_text: choice,
                })),
              }}
              text={sample.why}
            />
          </div>
        )}
      </div>
    </MathFractions.Provider>
  );
}
