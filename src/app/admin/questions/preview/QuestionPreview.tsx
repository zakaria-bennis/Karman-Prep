"use client";

// ============================================================
// QuestionPreview — pixel-faithful re-render of a bank question in
// the same split-view / fonts / explanation-toggle UI students see
// in QuizEngine. Driven purely by local state so admins can click
// through choices and explanations without affecting the database.
//
// Mirrors the production QuizEngine layout. Kept as a separate
// component (rather than reusing QuizEngine directly) because
// QuizEngine pulls real quiz state from useQuiz(); we don't want
// preview to thread through that pipeline.
// ============================================================

import type { Saved } from "@/lib/admin/changed";
import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check } from "lucide-react";
import MathText from "@/components/learn/MathText";
import QuestionTable from "@/components/learn/QuestionTable";
import ChartFigure from "@/components/learn/ChartFigure";
import FigureFrame from "@/components/learn/FigureFrame";
import GeometryFigure from "@/components/learn/GeometryFigure";
import { MissingFigure } from "@/app/admin/bank/MissingFigure";
import { drawnFigure } from "@/lib/figures/question-figure";
import { cn } from "@/lib/utils";
import type { QuizQuestionWithChoices, AnswerLetter } from "@/types/quiz";
import { leaving } from "@/app/admin/_portal/unsaved";
import { EditableMathText } from "./EditableMathText";
import { EditedChip } from "@/components/admin/EditedChip";
import { TableChoiceOption } from "@/components/learn/quiz/TableChoiceOption";

const LETTERS: AnswerLetter[] = ["A", "B", "C", "D"];

/** Optional inline-edit hooks. When provided, the question, passage,
 *  and explanation texts become click-to-edit. The history chip
 *  appears next to fields listed in `editedFields`. */
export interface PreviewEditProps {
  questionId: string;
  editedFields: Set<string>;
  onSave: (field: string, value: string, was: string) => Promise<Saved>;
}

export function QuestionPreview({
  q,
  edit,
  readOnly = false,
}: {
  q: QuizQuestionWithChoices;
  edit?: PreviewEditProps;
  readOnly?: boolean;
}) {
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showExplanations, setShowExplanations] = useState(false);

  // Reset all preview state whenever the active question changes.
  useEffect(() => {
    setSelectedAnswer(null);
    setIsSubmitted(false);
    setShowExplanations(false);
  }, [q.id]);

  const sortedChoices = useMemo(
    () => [...q.answer_choices].sort((a, b) => (a.letter > b.letter ? 1 : -1)),
    [q]
  );
  const correctLetter = q.correct_answer;
  const hasPassage = !!(q.passage_intro || q.passage || q.passage_a || q.passage_b);
  const inExplanationMode = isSubmitted && showExplanations;
  const perChoiceMap = q.explanation_per_choice as Record<string, string | undefined> | null;

  // ── Buttons row at the bottom of the choices ─────────────────
  const choicesButtonRow = readOnly ? null : !isSubmitted ? (
    selectedAnswer ? (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-6 flex justify-end"
      >
        <button
          onClick={() => setIsSubmitted(true)}
          className="rounded-xl bg-[color:var(--accent)] px-8 py-3 text-sm font-semibold text-[color:var(--accent-ink)] underline-offset-4 transition-colors hover:bg-[color:var(--accent)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ink)] active:bg-[color:var(--accent)] active:underline"
        >
          Simulate submit
        </button>
      </motion.div>
    ) : null
  ) : !showExplanations ? (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-6 flex flex-wrap justify-end gap-3"
    >
      <button
        onClick={() => {
          setIsSubmitted(false);
          setSelectedAnswer(null);
        }}
        className="rounded-xl border border-[color:var(--line)] bg-[color:var(--raised)] px-6 py-3 text-sm font-semibold text-[color:var(--ink)] transition-colors hover:bg-[color:var(--raised)] active:bg-[color:var(--raised)]"
      >
        Reset
      </button>
      <button
        onClick={() => leaving(() => setShowExplanations(true))}
        className="rounded-xl bg-[color:var(--accent)] px-8 py-3 text-sm font-semibold text-[color:var(--accent-ink)] underline-offset-4 transition-colors hover:bg-[color:var(--accent)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ink)] active:bg-[color:var(--accent)] active:underline"
      >
        Show explanations
      </button>
    </motion.div>
  ) : null;

  // ── Choices block (renders left in explanation mode, right otherwise) ──
  const choicesBlock =
    q.answer_format === "numeric_entry" ? (
      <div className="mt-7">
        <input
          type="text"
          placeholder="Type your answer…"
          value={selectedAnswer ?? ""}
          onChange={(e) => !isSubmitted && setSelectedAnswer(e.target.value)}
          disabled={isSubmitted}
          className={cn(
            "w-full rounded-xl border border-[color:var(--line)] bg-[color:var(--card)] px-5 py-4 text-[16px] text-[color:var(--ink)]",
            "focus:border-[color-mix(in_srgb,var(--info)_40%,transparent)] focus:outline-none"
          )}
        />
        {isSubmitted && (
          <div className="mt-3 text-sm">
            <span className="text-[color:var(--mute)]">Correct answer: </span>
            <span className="font-semibold text-[color:var(--good)]">
              <MathText text={q.correct_answer} />
            </span>
            {q.numeric_tolerance ? (
              <span className="text-[color:var(--mute)]"> (±{q.numeric_tolerance})</span>
            ) : null}
          </div>
        )}
      </div>
    ) : (
      <div className="mt-7 space-y-3">
        {sortedChoices.map((choice) => {
          const letter = choice.letter;
          const isSelected = selectedAnswer === letter;
          const isCorrect = letter === correctLetter;
          const showCorrect = isSubmitted && isCorrect;
          const showWrong = isSubmitted && isSelected && !isCorrect;
          if (choice.choice_table_data) {
            return (
              <TableChoiceOption
                key={letter}
                id={`preview-${q.id}-choice-${letter}`}
                groupName={`preview-${q.id}-choice`}
                letter={letter}
                table={choice.choice_table_data}
                selected={isSelected}
                submitted={isSubmitted}
                correct={isCorrect}
                onSelect={readOnly ? () => undefined : setSelectedAnswer}
              />
            );
          }
          return (
            <button
              key={letter}
              onClick={() => !readOnly && !isSubmitted && setSelectedAnswer(letter)}
              disabled={readOnly || isSubmitted}
              className={cn(
                "w-full rounded-xl border px-5 py-3.5 text-left transition-all",
                "flex items-start gap-4",
                !isSubmitted &&
                  "cursor-pointer hover:border-[color-mix(in_srgb,var(--info)_40%,transparent)] hover:bg-[color-mix(in_srgb,var(--info)_5%,transparent)] active:border-[color-mix(in_srgb,var(--info)_25%,transparent)] active:bg-[color-mix(in_srgb,var(--info)_5%,transparent)]",
                isSelected &&
                  !isSubmitted &&
                  "border-[color-mix(in_srgb,var(--info)_40%,transparent)] bg-[color-mix(in_srgb,var(--info)_10%,transparent)]",
                !isSelected && !isSubmitted && "border-[color:var(--line)] bg-[color:var(--card)]",
                showCorrect &&
                  "border-[color-mix(in_srgb,var(--good)_40%,transparent)] bg-[color-mix(in_srgb,var(--good)_15%,transparent)]",
                showWrong &&
                  "border-[color-mix(in_srgb,var(--late)_40%,transparent)] bg-[color-mix(in_srgb,var(--late)_15%,transparent)]",
                isSubmitted && !isSelected && !isCorrect && "border-[color:var(--line)] opacity-50"
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold",
                  !isSubmitted && !isSelected && "bg-[color:var(--raised)] text-[color:var(--ink)]",
                  !isSubmitted &&
                    isSelected &&
                    "bg-[color:var(--accent)] text-[color:var(--accent-ink)]",
                  showCorrect &&
                    "bg-[color-mix(in_srgb,var(--good)_28%,transparent)] text-[color:var(--ink)]",
                  showWrong &&
                    "bg-[color-mix(in_srgb,var(--late)_28%,transparent)] text-[color:var(--ink)]",
                  isSubmitted &&
                    !isSelected &&
                    !isCorrect &&
                    "bg-[color:var(--raised)] text-[color:var(--mute)]"
                )}
              >
                {showCorrect ? <Check className="h-3.5 w-3.5" /> : letter}
              </span>
              <span className="flex-1 text-[16px] leading-[1.5] text-[color:var(--ink)]">
                {choice.choice_figure_spec ? (
                  <FigureFrame
                    spec={choice.choice_figure_spec}
                    alt={choice.choice_text}
                    className="my-0"
                  />
                ) : (
                  <MathText text={choice.choice_text} />
                )}
              </span>
            </button>
          );
        })}
      </div>
    );

  const questionPanel = (
    <div className="mx-auto max-w-xl">
      <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--mute)]">
        {q.topic_cluster}
      </p>
      <h2 className="text-[19px] font-medium leading-[1.5] text-[color:var(--ink)] md:text-[20px]">
        {edit ? (
          <>
            <EditableMathText
              value={q.question_text ?? ""}
              onSave={(v, was) => edit.onSave("question_text", v, was)}
              label="Question text"
            />
            <FieldChip edit={edit} field="question_text" />
          </>
        ) : (
          <MathText text={q.question_text} />
        )}
      </h2>
      {choicesBlock}
      {choicesButtonRow}
    </div>
  );

  const explanationsPanel = (
    <motion.div
      key="explanations"
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 16 }}
      transition={{ duration: 0.2 }}
      className="mx-auto max-w-xl"
    >
      <h3 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--mute)]">
        Explanation
      </h3>

      {(edit || q.explanation_text) && (
        <div className="mb-6 text-[16px] leading-[1.6] text-[color:var(--ink)]">
          {edit ? (
            <>
              <EditableMathText
                value={q.explanation_text ?? ""}
                onSave={(v, was) => edit.onSave("explanation_text", v, was)}
                label="Explanation"
                className="block whitespace-pre-wrap"
              />
              <FieldChip edit={edit} field="explanation_text" />
            </>
          ) : (
            <MathText text={q.explanation_text} className="block whitespace-pre-wrap" />
          )}
        </div>
      )}

      {perChoiceMap && q.answer_format === "multiple_choice" && (
        <div className="mb-6 space-y-3">
          {LETTERS.map((letter) => {
            const expl = perChoiceMap[letter];
            if (!expl) return null;
            const isCorrect = letter === correctLetter;
            const isStudentChoice = selectedAnswer === letter;
            return (
              <div
                key={letter}
                className={cn(
                  "flex items-start gap-3 rounded-xl border px-4 py-3",
                  isCorrect &&
                    "border-[color-mix(in_srgb,var(--good)_40%,transparent)] bg-[color-mix(in_srgb,var(--good)_5%,transparent)]",
                  !isCorrect &&
                    isStudentChoice &&
                    "border-[color-mix(in_srgb,var(--late)_40%,transparent)] bg-[color-mix(in_srgb,var(--late)_5%,transparent)]",
                  !isCorrect &&
                    !isStudentChoice &&
                    "border-[color:var(--line)] bg-[color-mix(in_srgb,var(--card)_40%,transparent)]"
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold",
                    isCorrect &&
                      "bg-[color-mix(in_srgb,var(--good)_28%,transparent)] text-[color:var(--ink)]",
                    !isCorrect &&
                      isStudentChoice &&
                      "bg-[color-mix(in_srgb,var(--late)_28%,transparent)] text-[color:var(--ink)]",
                    !isCorrect &&
                      !isStudentChoice &&
                      "bg-[color:var(--raised)] text-[color:var(--ink)]"
                  )}
                >
                  {letter}
                </span>
                <div className="flex-1 text-[16px] leading-[1.5] text-[color:var(--ink)]">
                  {(isCorrect || isStudentChoice) && (
                    <span
                      className={cn(
                        "mr-2 inline-block align-middle text-[10px] font-bold uppercase tracking-wider",
                        isCorrect ? "text-[color:var(--good)]" : "text-[color:var(--late)]"
                      )}
                    >
                      {isCorrect ? "Correct" : "Your answer"}
                    </span>
                  )}
                  <MathText text={expl} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(edit || q.desmos_strategy) && (
        <div className="mb-6 rounded-xl border border-[color-mix(in_srgb,var(--info)_30%,transparent)] bg-[color-mix(in_srgb,var(--info)_5%,transparent)] p-4">
          <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[color:var(--info)]">
            Desmos strategy
            {edit && <FieldChip edit={edit} field="desmos_strategy" />}
          </div>
          <div className="text-[16px] leading-[1.6] text-[color:var(--info)]">
            {edit ? (
              <EditableMathText
                value={q.desmos_strategy ?? ""}
                onSave={(v, was) => edit.onSave("desmos_strategy", v, was)}
                label="Calculator tip"
                className="block whitespace-pre-wrap"
                allowEmpty
                placeholder="Add a calculator tip"
              />
            ) : (
              <MathText text={q.desmos_strategy ?? ""} className="block whitespace-pre-wrap" />
            )}
          </div>
        </div>
      )}

      <div className="mt-6 flex justify-end gap-3 border-t border-[color-mix(in_srgb,var(--line)_60%,transparent)] pt-2">
        <button
          onClick={() => leaving(() => setShowExplanations(false))}
          className="rounded-xl border border-[color:var(--line)] bg-[color:var(--raised)] px-6 py-3 text-sm font-semibold text-[color:var(--ink)] transition-colors hover:bg-[color:var(--raised)] active:bg-[color:var(--raised)]"
        >
          Hide explanations
        </button>
      </div>
    </motion.div>
  );

  // Figure card: the figure a student screen draws (drawnFigure), or a line that says it is missing.
  const figure = drawnFigure(q);
  const hasFigure = !!figure || !!q.figure_kind;
  const figureCard =
    figure === "table" ? (
      <div className="mb-6 flex justify-center">
        <QuestionTable data={q.figure_table_data!} />
      </div>
    ) : figure === "chart" ? (
      <div className="mb-6 flex justify-center">
        <ChartFigure
          data={q.figure_chart_data!}
          subject={q.subject ?? null}
          alt={q.image_alt ?? undefined}
          className="max-w-2xl"
        />
      </div>
    ) : figure === "geometric" ? (
      <div className="mb-6 flex justify-center">
        <GeometryFigure data={q.figure_geometry_data!} className="max-w-2xl" />
      </div>
    ) : figure ? (
      <FigureFrame
        spec={q.figure_spec}
        src={q.image_url}
        svg={q.figure_svg}
        alt={q.image_alt ?? "Question figure"}
        className="mb-6"
      />
    ) : (
      <MissingFigure q={q} />
    );

  const passageBlock = (
    <article className="mx-auto max-w-prose font-serif text-[17px] leading-[1.7] text-[color:var(--ink)]">
      {q.passage_a && q.passage_b ? (
        <>
          <section className="mb-7">
            <div className="mb-2 flex items-center gap-2 font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-[color:var(--mute)]">
              Text 1{edit && <FieldChip edit={edit} field="passage_a" />}
            </div>
            {edit ? (
              <EditableMathText
                value={q.passage_a ?? ""}
                onSave={(v, was) => edit.onSave("passage_a", v, was)}
                label="Text 1"
                className="block whitespace-pre-wrap"
              />
            ) : (
              <MathText text={q.passage_a} className="block whitespace-pre-wrap" />
            )}
          </section>
          <section>
            <div className="mb-2 flex items-center gap-2 font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-[color:var(--mute)]">
              Text 2{edit && <FieldChip edit={edit} field="passage_b" />}
            </div>
            {edit ? (
              <EditableMathText
                value={q.passage_b ?? ""}
                onSave={(v, was) => edit.onSave("passage_b", v, was)}
                label="Text 2"
                className="block whitespace-pre-wrap"
              />
            ) : (
              <MathText text={q.passage_b} className="block whitespace-pre-wrap" />
            )}
          </section>
        </>
      ) : (
        <>
          {(edit || q.passage_intro) && (
            <p className="mb-5">
              {edit ? (
                <>
                  <EditableMathText
                    value={q.passage_intro ?? ""}
                    onSave={(v, was) => edit.onSave("passage_intro", v, was)}
                    label="Opening line"
                    allowEmpty
                    placeholder="Add an opening line"
                  />
                  <FieldChip edit={edit} field="passage_intro" />
                </>
              ) : (
                <MathText text={q.passage_intro ?? ""} />
              )}
            </p>
          )}
          {(edit || q.passage) &&
            (edit ? (
              <>
                <EditableMathText
                  value={q.passage ?? ""}
                  onSave={(v, was) => edit.onSave("passage", v, was)}
                  label="Passage"
                  className="block whitespace-pre-wrap"
                  allowEmpty
                  placeholder="Add a passage"
                />
                <FieldChip edit={edit} field="passage" />
              </>
            ) : (
              <MathText text={q.passage ?? ""} className="block whitespace-pre-wrap" />
            ))}
        </>
      )}
    </article>
  );

  // ── Layout ───────────────────────────────────────────────────
  if (hasPassage || hasFigure) {
    return (
      <div className="grid min-h-[640px] divide-y divide-[color:var(--line)] md:grid-cols-2 md:divide-x md:divide-y-0">
        {/* LEFT */}
        <div className="max-h-[calc(100vh-13rem)] overflow-y-auto px-6 py-8 md:px-10">
          {figureCard}
          {hasPassage && passageBlock}
          {inExplanationMode && (
            <div className="mt-10 border-t border-[color-mix(in_srgb,var(--line)_50%,transparent)] pt-6">
              {questionPanel}
            </div>
          )}
        </div>
        {/* RIGHT */}
        <div className="max-h-[calc(100vh-13rem)] overflow-y-auto px-6 py-8 md:px-10">
          <AnimatePresence mode="wait" initial={false}>
            {inExplanationMode ? (
              explanationsPanel
            ) : (
              <motion.div
                key="question"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.2 }}
              >
                {questionPanel}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  }

  if (inExplanationMode) {
    return (
      <div className="grid min-h-[640px] divide-y divide-[color:var(--line)] md:grid-cols-2 md:divide-x md:divide-y-0">
        <div className="max-h-[calc(100vh-13rem)] overflow-y-auto px-6 py-8 md:px-10">
          {questionPanel}
        </div>
        <div className="max-h-[calc(100vh-13rem)] overflow-y-auto px-6 py-8 md:px-10">
          {explanationsPanel}
        </div>
      </div>
    );
  }

  return <div className="mx-auto max-w-3xl px-6 py-8">{questionPanel}</div>;
}

/** Small wrapper so callers don't need to thread questionId / editedFields
 *  through every chip site — just `<FieldChip edit={edit} field="…" />`. */
function FieldChip({ edit, field }: { edit: PreviewEditProps; field: string }) {
  if (!edit.editedFields.has(field)) return null;
  return (
    <span className="ml-2 align-middle">
      <EditedChip questionId={edit.questionId} fieldKey={field} fieldLabel={field} />
    </span>
  );
}
