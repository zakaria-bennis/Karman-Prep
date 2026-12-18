"use client";

import { useMemo } from "react";
import MathText from "./MathText";
import { MathFractions } from "./math-fractions-context";
import ReviewedSinglePassage from "./ReviewedSinglePassage";
import QuestionTable from "./QuestionTable";
import ChartFigure from "./ChartFigure";
import GeometryFigure from "./GeometryFigure";
import FigureFrame from "./FigureFrame";
import FigureChoices from "./figures/FigureChoices";
import { hasFigureChoices, withSpecTables } from "@/lib/figures/engine/choice-routing";
import { useSpecParser } from "./figures/engine-loader";
import { drawnFigure } from "@/lib/figures/question-figure";
import { figureLeadsText } from "@/lib/figures/figure-order";
import type { QuizReviewContent } from "@/lib/quiz-review-content";

/** Reuse the same math, native figure and table renderers as active practice. */
export default function QuizReviewQuestion({ question: q }: { question: QuizReviewContent }) {
  // A table choice_figure_spec takes the table-choice path; drawn ones the figure grid.
  const parse = useSpecParser(q);
  const choices = useMemo(
    () =>
      withSpecTables(
        [...q.answer_choices].sort((a, b) => a.letter.localeCompare(b.letter)),
        parse
      ),
    [q, parse]
  );
  const figureChoices = useMemo(() => hasFigureChoices(choices, parse), [choices, parse]);
  const drawn = useMemo(() => drawnFigure(q, parse), [q, parse]);
  const figureFirst = figureLeadsText(q.subject);
  const figure =
    drawn === "table" ? (
      <QuestionTable data={q.figure_table_data!} />
    ) : drawn === "chart" ? (
      <ChartFigure data={q.figure_chart_data!} subject={q.subject} alt={q.image_alt ?? undefined} />
    ) : drawn === "geometric" ? (
      <GeometryFigure data={q.figure_geometry_data!} className="max-w-2xl" />
    ) : drawn === "spec" || drawn === "image" ? (
      <FigureFrame
        spec={q.figure_spec}
        src={q.image_url}
        svg={q.figure_svg}
        alt={q.image_alt ?? "Question figure"}
      />
    ) : null;
  return (
    <MathFractions.Provider value={q.subject === "math"}>
      <div className="mt-4 min-w-0 space-y-4 text-ivory">
        {figureFirst && figure}
        <ReviewedSinglePassage
          intro={q.passage_intro}
          passage={q.passage}
          display={q.reviewed_passage}
          treatBlankWord
        />
        {q.passage_a && (
          <div>
            <p className="mb-2 text-sm font-semibold">Text 1</p>
            <MathText text={q.passage_a} treatBlankWord />
          </div>
        )}
        {q.passage_b && (
          <div>
            <p className="mb-2 text-sm font-semibold">Text 2</p>
            <MathText text={q.passage_b} treatBlankWord />
          </div>
        )}
        {!figureFirst && figure}
        <MathText
          text={q.question_text}
          serializedFunctionLines={q.subject === "math"}
          equationLines={q.subject === "math"}
        />
        {q.answer_format !== "numeric_entry" && figureChoices ? (
          <FigureChoices choices={choices} serializedFunctionLines={q.subject === "math"} />
        ) : q.answer_format !== "numeric_entry" ? (
          <ul className="space-y-2">
            {choices.map((choice) => (
              <li key={choice.id} className="min-w-0 rounded-lg border border-bronze p-3">
                <p className="mb-1 text-sm font-semibold">Choice {choice.letter}</p>
                {choice.choice_table_data ? (
                  <QuestionTable
                    data={choice.choice_table_data}
                    ariaLabel={`Choice ${choice.letter} data table`}
                    className="max-w-full"
                  />
                ) : (
                  <MathText
                    text={choice.choice_text}
                    serializedFunctionLines={q.subject === "math"}
                  />
                )}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="rounded-lg border border-bronze bg-surface-raised p-4">
          <p className="mb-2 text-sm font-semibold">Current correct answer</p>
          <MathText text={q.correct_answer} />
          {q.explanation_text && (
            <div className="mt-3">
              <MathText text={q.explanation_text} />
            </div>
          )}
          {q.explanation_per_choice &&
            Object.entries(q.explanation_per_choice).map(
              ([letter, explanation]) =>
                explanation && (
                  <div key={letter} className="mt-3">
                    <p className="text-sm font-semibold">Choice {letter} explanation</p>
                    <MathText text={explanation} />
                  </div>
                )
            )}
          {q.subject === "math" && q.desmos_strategy && (
            <div className="mt-3">
              <p className="text-sm font-semibold">Desmos strategy</p>
              <MathText text={q.desmos_strategy} />
            </div>
          )}
        </div>
      </div>
    </MathFractions.Provider>
  );
}
