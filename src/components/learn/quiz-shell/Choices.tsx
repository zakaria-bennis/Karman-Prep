"use client";
import { tidyMathText } from "@/lib/quiz/tidy-math";
import { unwrapMathProse, unwrapProse } from "@/lib/quiz/stem-layout";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalculatorChoiceAction,
  CalculatorTableAction,
} from "@/components/calculator/CalculatorSourceAction";
import { useCalculator } from "@/components/calculator/CalculatorScope";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { describeChoiceTable, uprightChoiceTable } from "@/lib/question-bank/choice-table";
import { hasFigureChoices, withSpecTables } from "@/lib/figures/engine/choice-routing";
import type { StudentQuizQuestion } from "@/types/quiz";
import MathText from "../MathText";
import QuestionTable from "../QuestionTable";
import FigureChoices from "../figures/FigureChoices";
import { useSpecParser } from "../figures/engine-loader";
import styles from "./pane.module.css";
import ink from "./ink.module.css";
import { useCrossMode } from "./cross-mode";
import cross from "./cross-out.module.css";
import { CrossOutIcon } from "./icons";
import { BOUNCE, useShellMotion } from "./motion";
import { useFigureDraw } from "./use-figure-draw";
import { usePencil } from "./pencil-context";
import { ChoiceGuide, useRuledOut } from "./explain/ChoiceGuide";

/** One line with a fraction in it: the letter stands level with the middle of the line. */
const tallMath = (text: string) =>
  /\\[dt]?frac|[$(].*\//.test(text) &&
  (/^\s*(?:\$[^$]+\$|\\\((?:(?!\\\)).)+\\\))\s*$/.test(text) ||
    text.replace(/\\[a-z]+|[{}$\\()]/g, "").length < 36);

export type ChoiceState = {
  answer: string | null;
  crossedOut: string[];
  /** Set once graded or in review: the correct letter. */
  correct: string | null;
  locked: boolean;
};

/** A sentence with no math but plain numbers has nothing for the calculator, so no room is kept for its button. */
const inWords = (text: string) => {
  const words = text.replace(/\$[\d.,{}\s]+\$/g, ""); // a year or a count is typeset, too
  return /[a-z]{4}/i.test(words) && !/[$\\=]/.test(words);
};

/** A wrong pick shakes like a head saying no: quick, then smaller each time, then still. */
const SHAKE = [0, -8, 7, -5, 3, -1, 0];
/** A right pick lifts a little and settles back into place. */
const LIFT = [0, -5, 0];
const LIFT_SCALE = [1, 1.018, 1];

function suffix(letter: string, s: ChoiceState): string {
  if (s.correct === letter) return ", correct answer";
  if (s.correct && s.answer === letter) return ", your answer";
  if (s.crossedOut.includes(letter)) return ", crossed out";
  return "";
}

function ChoiceRow({
  letter,
  className = styles.choiceRow,
  selected,
  children,
}: {
  letter: string;
  className?: string;
  selected?: boolean;
  children: ReactNode;
}) {
  const out = useRuledOut(letter);
  return (
    <div
      className={className}
      data-ink-choice={letter}
      data-selected={selected || undefined}
      data-ruled-out={out}
    >
      {children}
    </div>
  );
}

/** Answer choices as one radio group, with a cross-out button and the calculator Transfer inside
 *  each choice. */
export function Choices({
  q,
  state,
  onPick,
  onCross,
  pickOffer = null,
}: {
  q: StudentQuizQuestion;
  state: ChoiceState;
  onPick(letter: string): void;
  onCross(letter: string): void;
  /** A letter the student circled with the pencil: offer it, never pick it (spec: "Pick C?"). */
  pickOffer?: string | null;
}) {
  const hasCalculator = useCalculator() !== null;
  // A phone's cross-out switch (cross-mode.tsx): on, a tap on an answer crosses it out, and a tap
  // on a crossed-out one brings it back, so that one stays pressable.
  const crossMode = useCrossMode();
  const crossing = !!crossMode?.on && !state.locked;
  const { reduced } = useShellMotion();
  // Answer feedback plays when the answer is graded in front of the student, not when a graded
  // question is opened again in review (each question mounts its own choices).
  const [gradedAtMount] = useState(() => !!state.correct);
  const live = !reduced && !gradedAtMount;
  // No press squash while the pencil is writing across the choices.
  const pencilOn = !!usePencil()?.pencilOn;
  // A table choice_figure_spec takes the table-choice path; drawn ones the figure grid.
  const parse = useSpecParser(q);
  const choices = useMemo(
    () =>
      withSpecTables(
        [...q.answer_choices].sort((a, b) => (a.letter > b.letter ? 1 : -1)),
        parse
      ),
    [q.answer_choices, parse]
  );
  const figureChoices = useMemo(() => hasFigureChoices(choices, parse), [choices, parse]);
  const tables = choices.length > 0 && choices.every((c) => c.choice_table_data);
  const stem = { text: q.question_text, serializedFunctionLines: q.subject === "math" };
  // graph and table answers draw themselves in, as the question's figure does
  const drawRef = useRef<HTMLDivElement>(null);
  useFigureDraw(drawRef, `${q.id}:choices`, reduced || gradedAtMount || !(figureChoices || tables));

  if (figureChoices) {
    return (
      <div ref={drawRef} className="contents">
        <FigureChoices
          radio
          choices={choices}
          selected={state.answer}
          onSelect={(letter) => !state.locked && (crossing ? onCross(letter) : onPick(letter))}
          disabled={state.locked}
          submitted={!!state.correct}
          correctLetter={state.correct ?? undefined}
          crossed={(letter) => state.crossedOut.includes(letter)}
          crossedPressable={crossing}
          onToggleCrossed={state.locked ? undefined : onCross}
          serializedFunctionLines={q.subject === "math"}
        />
      </div>
    );
  }

  return (
    <div
      ref={drawRef}
      role="radiogroup"
      aria-label="Answer choices"
      className={tables ? styles.tableChoices : styles.choices}
    >
      {choices.map((c) => {
        const letter = c.letter;
        const selected = state.answer === letter;
        const crossed = state.crossedOut.includes(letter);
        const isCorrect = state.correct === letter;
        const isWrong = !!state.correct && selected && !isCorrect;
        const disabled = state.locked;
        const pick = () => !disabled && (crossing ? onCross(letter) : !crossed && onPick(letter));
        // Its own button beside the answer, never inside it: crossing out never picks.
        // On a phone the switch beside the bookmark crosses out instead (cross-mode.tsx).
        const crossButton = !state.locked && !crossMode && (
          <button
            type="button"
            className={cross.button}
            aria-label={crossed ? `Restore choice ${letter}` : `Cross out choice ${letter}`}
            aria-pressed={crossed}
            onClick={(e) => {
              onCross(letter);
              // A press by finger or mouse lets go of the focus: it sits in the calculator's
              // cluster, whose focus would show the calculator pill on a crossed-out answer.
              // A press from the keyboard (detail 0) keeps it there.
              if (e.detail > 0) e.currentTarget.blur();
            }}
          >
            <CrossOutIcon state={crossed ? "on" : "off"} />
          </button>
        );
        if (c.choice_table_data) {
          const table = uprightChoiceTable(c.choice_table_data);
          return (
            <ChoiceRow
              key={letter}
              letter={letter}
              selected={selected}
              className={`${styles.tableChoice} ${crossed ? styles.crossed : ""} ${
                isCorrect ? styles.correct : isWrong ? styles.wrong : ""
              }`}
            >
              <div
                className={styles.tableChoiceHead}
                data-calculator-cluster={hasCalculator ? "" : undefined}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled || (crossed && !crossing)}
                  className={`${styles.choice} ${styles.tableChoiceButton}`}
                  onClick={pick}
                >
                  <span data-choice-badge className={styles.badge}>
                    {/* the picked letter fills, as a worded answer's does: without the fill its
                        letter (drawn in the page's tone) disappears */}
                    <AnimatePresence>
                      {selected && (
                        <motion.span
                          className={styles.badgeFill}
                          initial={reduced ? { opacity: 0 } : { scale: 0 }}
                          animate={reduced ? { opacity: 1 } : { scale: 1 }}
                          exit={reduced ? { opacity: 0 } : { scale: 0 }}
                          transition={BOUNCE}
                        />
                      )}
                    </AnimatePresence>
                    <span className={styles.badgeLetter}>{letter}</span>
                  </span>
                  <span className={styles.srOnly}>
                    <MathText text={describeChoiceTable(table)} />
                    {suffix(letter, state)}
                  </span>
                </button>
                <span className={styles.spacer} />
                {crossButton}
                {
                  <CalculatorTableAction
                    slot="cluster"
                    rows={table.rows}
                    headers={table.header_row ?? undefined}
                    itemId={`choice:${letter}`}
                  />
                }
              </div>
              <div className={styles.tableScroll} onClick={pick}>
                <QuestionTable
                  data={table}
                  ariaLabel={`Choice ${letter} data table`}
                  // centered in its card (founder, 2026-12-20)
                  className="mx-auto my-2 block w-fit max-w-full shadow-none"
                />
              </div>
              <ChoiceGuide letter={letter} />
            </ChoiceRow>
          );
        }

        const sends = hasCalculator && q.subject === "math" && !inWords(c.choice_text);
        return (
          <ChoiceRow key={letter} letter={letter}>
            <motion.button
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled || (crossed && !crossing)}
              className={`${styles.choice} ${crossed ? styles.crossed : ""} ${
                isCorrect ? styles.correct : isWrong ? styles.wrong : ""
              }`}
              data-tall={tallMath(c.choice_text) || undefined}
              onClick={pick}
              whileTap={disabled || reduced || pencilOn ? undefined : { scale: 0.985 }}
              animate={
                isWrong && live
                  ? { x: SHAKE }
                  : isCorrect && selected && live
                    ? { y: LIFT, scale: LIFT_SCALE }
                    : { x: 0, y: 0, scale: 1 }
              }
              // A spring cannot run a keyframe list: the shake and the lift are short tweens.
              transition={
                isWrong && live
                  ? { x: { type: "tween", duration: 0.5, ease: "easeOut" } }
                  : isCorrect && selected && live
                    ? { type: "tween", duration: 0.55, times: [0, 0.35, 1], ease: "easeOut" }
                    : BOUNCE
              }
            >
              {isCorrect && live && (
                // A ring of the right colour washes out from the right answer: at once when it
                // was the student's pick, a beat after the shake when it shows what was right.
                <motion.span
                  className={styles.ripple}
                  aria-hidden="true"
                  initial={{ opacity: 0.7, scale: 0.97 }}
                  animate={{ opacity: 0, scale: 1.05 }}
                  transition={{ duration: 0.75, ease: "easeOut", delay: selected ? 0.05 : 0.4 }}
                />
              )}
              <span data-choice-badge className={styles.badge}>
                <AnimatePresence>
                  {selected && (
                    <motion.span
                      className={styles.badgeFill}
                      initial={reduced ? { opacity: 0 } : { scale: 0 }}
                      animate={reduced ? { opacity: 1 } : { scale: 1 }}
                      exit={reduced ? { opacity: 0 } : { scale: 0 }}
                      transition={BOUNCE}
                    />
                  )}
                </AnimatePresence>
                <span className={styles.badgeLetter}>{letter}</span>
              </span>
              <span className={styles.choiceText}>
                {/* the explanation's light on these words, behind them (MarkLayer) */}
                <span data-choice-marks="" className={styles.choiceMarks} />
                {/* The tools take room on the first line only, so the words use the full width
                    below them, with even margins (founder, 2026-12-20: never one or two words a
                    line; the same air on both sides on a computer) */}
                {(crossButton || hasCalculator) && (
                  <span
                    aria-hidden="true"
                    className={styles.toolRoom}
                    data-cross={crossButton ? "1" : "0"}
                    data-calc={sends ? "1" : "0"}
                  />
                )}
                <span data-choice-words="">
                  <MathText
                    text={
                      q.subject === "math"
                        ? tidyMathText(unwrapMathProse(c.choice_text))
                        : unwrapProse(c.choice_text)
                    }
                    serializedFunctionLines={q.subject === "math"}
                  />
                </span>
                <span className={styles.srOnly}>{suffix(letter, state)}</span>
              </span>
            </motion.button>
            <ChoiceGuide letter={letter} />
            <AnimatePresence>
              {pickOffer === letter && !state.locked && !crossed && (
                <motion.button
                  type="button"
                  className={ink.pick}
                  initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6, x: -8 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={reduced ? { duration: 0.15 } : BOUNCE}
                  onClick={() => onPick(letter)}
                >
                  Pick {letter}?
                </motion.button>
              )}
            </AnimatePresence>
            {(crossButton || hasCalculator) && (
              <div
                className={styles.tools}
                data-calculator-cluster={hasCalculator ? "" : undefined}
                // how many tools, so the pill keeps their room before the calculator's loads
                data-tools={(crossButton ? 1 : 0) + (sends ? 1 : 0)}
              >
                {crossButton}
                {q.subject === "math" && (
                  <CalculatorChoiceAction text={c.choice_text} letter={letter} stem={stem} />
                )}
              </div>
            )}
          </ChoiceRow>
        );
      })}
    </div>
  );
}
