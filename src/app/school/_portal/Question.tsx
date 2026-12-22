"use client";
// One question the class missed, as the students saw it: its figure and words, each choice with who
// picked it, the right one marked, and why it is right.
import FigureChoices from "@/components/learn/figures/FigureChoices";
import MathText from "@/components/learn/MathText";
import { MathFractions } from "@/components/learn/math-fractions-context";
import QuestionTable from "@/components/learn/QuestionTable";
import { ExplanationFigure } from "@/components/learn/quiz-shell/ExplanationFigure";
import { FigureSlot } from "@/components/learn/quiz-shell/FigureSlot";
import { useDrawnChoices } from "@/app/dashboard/student/_portal/MistakeLogFigure";
import { raisePowers } from "@/lib/quiz/tidy-math";
import type { ReviewQuestion } from "@/lib/school/review";
import r from "./review.module.css";

const LETTERS = "ABCDEFGH";

function Names({ who }: { who: readonly string[] }) {
  if (!who.length) return null;
  return (
    <span className={r.names}>
      {who.slice(0, 6).join(", ")}
      {who.length > 6 ? ` and ${who.length - 6} more` : ""}
    </span>
  );
}

export function Question({
  q,
  nameOf,
}: {
  q: ReviewQuestion;
  nameOf: ReadonlyMap<string, string>;
}) {
  const { sample, math } = q;
  const drawn = useDrawnChoices(sample.figure);
  const who = (pick: (m: ReviewQuestion["missed"][number]) => boolean) =>
    q.missed.filter(pick).map((m) => nameOf.get(m.seatId) ?? "A student");
  // typed answers: each wrong one with who typed it
  const typed = [...new Set(q.missed.map((m) => m.given.trim()))];
  return (
    <MathFractions.Provider value={math}>
      <div className={`figure-glass ${r.body}`}>
        {sample.figure && <FigureSlot q={sample.figure} calculator={false} />}
        <div className={r.prompt}>
          <MathText text={sample.prompt} serializedFunctionLines={math} equationLines={math} />
        </div>
        {sample.typed ? (
          <ol className={r.choices}>
            <li data-right="true">
              <i>=</i>
              <span>{sample.typed.correct}</span>
            </li>
            {typed.map((given) => (
              <li key={given}>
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
              submitted
              correctLetter={drawn.choices[sample.answer]?.letter}
              serializedFunctionLines={math}
              className={r.figures}
            />
            <ul className={r.picks}>
              {drawn.choices.map((c, i) => {
                const names = who((m) => m.picked === i);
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
                <li key={i} data-right={i === sample.answer || undefined}>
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
                  <Names who={who((m) => m.picked === i)} />
                </li>
              );
            })}
          </ol>
        )}
        {sample.why && (
          <div className={r.why}>
            <ExplanationFigure spec={sample.whyFigure} />
            <MathText text={raisePowers(sample.why)} />
          </div>
        )}
      </div>
    </MathFractions.Provider>
  );
}
