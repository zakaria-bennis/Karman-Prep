"use client";

// The pieces the Mistake Log is made of (MistakeLog.tsx):
//   QuestionRow        one question in a list, with a mark for correct or missed, and a small
//                      bookmark and flag when it carries them.
//   SessionOverview    what opens when a sitting is picked: how it went, at a glance. No questions
//                      are listed here (founder, 2026-11-16: "it does not show questions. Instead, it
//                      shows an overview of that particular session"). Two buttons lead on to them.
//   SessionQuestions   the sitting's questions: all, correct or missed.
//   QuestionView       one past question: the student's answer, the right answer and the
//                      explanation. There is no retry here (founder, 2026-11-15). He likes this
//                      layout and means to build the quiz engine on it (2026-11-16).
// The words are "correct" and "missed", never "incorrect" (founder, 2026-11-15).
import { standOf } from "@/lib/play/mastery";
import { motion } from "framer-motion";
import { useMemo, type ReactNode } from "react";
import { CardMark } from "./cards/CardMark";
import lib from "./library.module.css";
import type { Found } from "./progressBreakdowns";
import { dateOf, type Student } from "./progressData";
import {
  isWhole,
  MODES,
  numbered,
  wordsOf,
  type Asked,
  type Listed,
  type Session,
} from "./mistakeLogData";
import calc from "./mistakeLogCalculator.module.css";
import styles from "./mistakeLog.module.css";
import { clock, minSecWords, timeOfDay } from "./progressStats";
import GeneratedMark from "@/components/admin/GeneratedMark";
import MathText from "@/components/learn/MathText";
import { MathFractions } from "@/components/learn/math-fractions-context";
import QuestionTable from "@/components/learn/QuestionTable";
import FigureChoices from "@/components/learn/figures/FigureChoices";
import type { AskAbout } from "@/components/learn/quiz-shell/explain/ask-state";
import { Explanation } from "@/components/learn/quiz-shell/Explanation";
import {
  ExplainedProvider,
  useExplainedQuestion,
} from "@/components/learn/quiz-shell/explain/explained";
import { MarkLayer } from "@/components/learn/quiz-shell/explain/MarkLayer";
import { StagedFigure } from "@/components/learn/quiz-shell/explain/StagedFigure";
import { ChoiceGuide, useRuledOut } from "@/components/learn/quiz-shell/explain/ChoiceGuide";
import { FigureSlot } from "@/components/learn/quiz-shell/FigureSlot";
import { useDrawnChoices } from "./MistakeLogFigure";
import DidntLoad from "./DidntLoad";
import { questionOf } from "./mistakeExplained";
import { useGenerated } from "./play/useGenerated";
import { Check, Fixed } from "./FixedMark";
import { useStill } from "@/lib/painting/useStill";
import { gradedNote } from "@/lib/quiz/answer-box";
import kit from "@/components/portal-kit/kit.module.css";

export const dayName = (student: Student, day: number) =>
  day === student.days
    ? "Today"
    : day === student.days - 1
      ? "Yesterday"
      : dateOf(student, day).toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
        });

/** How long a sitting took, in words so it is not read as a time of day: minutes and seconds, or
 *  hours and minutes for an exam. */
export const took = (seconds: number) =>
  seconds >= 3600 ? clock(Math.round(seconds / 60)) : minSecWords(seconds);

export const Chevron = ({ back = false }: { back?: boolean }) => (
  <svg className={styles.chev} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path d={back ? "M14.500 6.500L9 12l5.500 5.500" : "M9.500 6.500l5.500 5.500-5.500 5.500"} />
  </svg>
);

/** Correct or missed, told by shape as well as by color. */
export function Mark({ right }: { right: boolean }) {
  return (
    <svg
      className={styles.mark}
      data-right={right}
      viewBox="0 0 20 20"
      width="20"
      height="20"
      role="img"
      aria-label={right ? "Correct" : "Missed"}
    >
      <circle cx="10" cy="10" r="9" />
      <path d={right ? "M6 10.300l2.700 2.700L14 7.500" : "M7 7l6 6M13 7l-6 6"} />
    </svg>
  );
}

export const Bookmark = ({ size = 16 }: { size?: number }) => (
  <svg className={styles.sign} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
    <path d="M7 4.500h10v15.500l-5-3.800-5 3.800z" />
  </svg>
);
/** Sent to the tutor: the quiz's raised hand (founder, 2026-11-08; "Send to tutor", 2026-12-18). */
export const Hand = ({ size = 16 }: { size?: number }) => (
  <svg
    className={`${styles.sign} ${styles.hand}`}
    viewBox="0 0 24 24"
    width={size}
    height={size}
    aria-hidden="true"
  >
    <path d="M8.5 12.5V7a1.5 1.5 0 0 1 3 0v5" />
    <path d="M11.5 11.5V5a1.5 1.5 0 0 1 3 0v6.5" />
    <path d="M14.5 11.5V6.5a1.5 1.5 0 0 1 3 0v7" />
    <path d="M17.5 10a1.5 1.5 0 0 1 3 0v4.5a7 7 0 0 1-7 7h-.8a6 6 0 0 1-4.5-2l-3.5-4a1.6 1.6 0 0 1 2.4-2.1l1.4 1.5V12.5" />
  </svg>
);

/** The top line of what is open beside the log: a way back a level, and a way to close it. Either
 *  may be missing: a phone has both in the page's own title row. */
export type Ways = { back?: { label: string; go: () => void }; close?: () => void };

export function BackIn({ back }: { back: NonNullable<Ways["back"]> }) {
  return (
    <button type="button" className={styles.backIn} onClick={back.go}>
      <Chevron back />
      {back.label}
    </button>
  );
}

export function Close({ close }: { close: () => void }) {
  return (
    <button type="button" className={styles.tool} aria-label="Close" title="Close" onClick={close}>
      <svg className={styles.chev} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M7 7l10 10M17 7L7 17" />
      </svg>
    </button>
  );
}

export type Marked = { bookmarked: boolean; flagged: boolean };

export function QuestionRow({
  q,
  name,
  small,
  marked,
  flags,
  onOpen,
}: {
  q: Listed;
  name: string;
  small?: string;
  marked: Marked;
  /** Whether this student can flag questions for a tutor (Cohort and Private). */
  flags: boolean;
  onOpen: () => void;
}) {
  return (
    <li>
      <button type="button" className={styles.row} data-q onClick={onOpen}>
        <Mark right={q.right} />
        <span className={styles.what}>
          <b>{name}</b>
          {small && <small>{small}</small>}
        </span>
        <span className={styles.signs}>
          {q.fixed && <Fixed />}
          {flags && marked.flagged && (
            <span role="img" aria-label="Sent to your tutor">
              <Hand />
            </span>
          )}
          {marked.bookmarked && (
            <span role="img" aria-label="Bookmarked">
              <Bookmark />
            </span>
          )}
        </span>
        <span className={styles.took}>{minSecWords(q.seconds)}</span>
        <Chevron />
      </button>
    </li>
  );
}

export const WITHIN = ["All", "Correct", "Missed"] as const;
export type Within = (typeof WITHIN)[number];
/** A choice between correct and missed only says something when the sitting has both. */
export const mixedOf = (session: Session) =>
  session.right > 0 && session.right < session.asked.length;
export const within = (session: Session, shown: Within) =>
  shown === "All" || !mixedOf(session)
    ? session.asked
    : session.asked.filter((q) => q.right === (shown === "Correct"));

/** One small square for each question, in the order they were asked: green correct, red missed.
 *  Pressing one opens that question. */
function Strip({ asked, onOpen }: { asked: Listed[]; onOpen: (q: Listed) => void }) {
  return (
    <p className={styles.strip}>
      {asked.map((q) => (
        <button
          key={q.id}
          type="button"
          data-right={q.right}
          aria-label={`${numbered(q)}, ${q.right ? "correct" : "missed"}`}
          onClick={() => onOpen(q)}
        />
      ))}
    </p>
  );
}

export function SessionOverview({
  student,
  session,
  named,
  ways,
  onQuestions,
  onOpen,
  onSkill,
}: {
  student: Student;
  session: Session;
  /** Whether the page's own title already names this sitting (a phone): it is not said twice. */
  named: boolean;
  ways: Ways;
  /** Goes on to the sitting's questions: all of them, or only the missed. */
  onQuestions: (shown: Within) => void;
  /** Opens one question, from its square. */
  onOpen: (q: Listed) => void;
  onSkill: (found: Found) => void;
}) {
  const many = session.asked.length;
  const sections = [...new Set(session.asked.map((q) => q.found.section))];
  // the skills missed, each once, in the order they were first missed
  const missed = session.asked
    .filter((q) => !q.right)
    .map((q) => q.found)
    .filter((f, i, all) => all.findIndex((x) => x.skill.name === f.skill.name) === i);
  const one = session.mode === "skill" ? session.asked[0].found : null;
  return (
    <>
      <header className={styles.qhead}>
        <div className={styles.head}>
          {!named && <h2>{session.name}</h2>}
          <p className={styles.when}>
            {session.mode === "skill" && `${MODES.skill}, `}
            {dayName(student, session.day)}, {timeOfDay(session.at)}
          </p>
        </div>
        {ways.close && <Close close={ways.close} />}
      </header>
      <div className={styles.facts}>
        {session.score !== undefined && (
          <div className={styles.fact}>
            <b>{session.score}</b>Score
          </div>
        )}
        <div className={styles.fact}>
          <b>
            {session.right} of {many}
          </b>
          Correct
        </div>
        <div className={styles.fact}>
          <b>{took(session.seconds)}</b>
          Time
        </div>
        {many > 1 && (
          <div className={styles.fact}>
            <b>{minSecWords(session.seconds / many)}</b>Pace
          </div>
        )}
      </div>

      {/* the sitting at a glance: each question as a square, a section to a line in an exam */}
      {many > 1 && (
        <div className={styles.part}>
          <h3>Answers</h3>
          {sections.length > 1 ? (
            sections.map((section) => (
              <div key={section} className={styles.lineOf}>
                <span>{section}</span>
                <Strip
                  asked={session.asked.filter((q) => q.found.section === section)}
                  onOpen={onOpen}
                />
              </div>
            ))
          ) : (
            <Strip asked={session.asked} onOpen={onOpen} />
          )}
        </div>
      )}

      {one ? (
        <div className={styles.part}>
          <h3>Skill</h3>
          <button type="button" className={styles.link} onClick={() => onSkill(one)}>
            <span>{one.skill.name}</span>
            <CardMark {...standOf(one.skill)} size={26} label />
            <Chevron />
          </button>
        </div>
      ) : (
        missed.length > 0 && (
          <div className={styles.part}>
            <h3>Missed skills</h3>
            <ul className={styles.rows}>
              {missed.slice(0, 6).map((found) => (
                <li key={found.skill.name}>
                  <button type="button" className={styles.link} onClick={() => onSkill(found)}>
                    <span>{found.skill.name}</span>
                    <CardMark {...standOf(found.skill)} size={26} label />
                    <Chevron />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={`${kit.go} ${styles.primary}`}
          onClick={() => {
            onQuestions("All");
          }}
        >
          View questions
        </button>
        {mixedOf(session) && (
          <button
            type="button"
            className={`${kit.quiet} ${styles.more}`}
            onClick={() => {
              onQuestions("Missed");
            }}
          >
            Missed only
          </button>
        )}
      </div>
    </>
  );
}

export function SessionQuestions({
  session,
  shown,
  onShown,
  markOf,
  flags,
  ways,
  onOpen,
}: {
  session: Session;
  shown: Within;
  onShown: (shown: Within) => void;
  markOf: (q: Listed) => Marked;
  flags: boolean;
  ways: Ways;
  onOpen: (q: Listed) => void;
}) {
  const still = useStill();
  return (
    <>
      {(ways.back || ways.close) && (
        <div className={styles.qhead}>
          {ways.back ? <BackIn back={ways.back} /> : <span />}
          {ways.close && <Close close={ways.close} />}
        </div>
      )}
      {mixedOf(session) && (
        <div className={`${lib.filter} ${styles.lenses}`} role="group" aria-label="Questions shown">
          {WITHIN.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={shown === name}
              onClick={() => {
                onShown(name);
              }}
            >
              {shown === name && (
                <motion.span
                  layoutId="mistakes-within"
                  className={lib.lens}
                  transition={
                    still ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 34 }
                  }
                />
              )}
              <span>{name}</span>
            </button>
          ))}
        </div>
      )}
      <ul className={styles.rows}>
        {within(session, shown).map((q) => (
          <QuestionRow
            key={q.id}
            q={q}
            name={numbered(q)}
            small={session.mode === "skill" ? undefined : q.found.skill.name}
            marked={markOf(q)}
            flags={flags}
            onOpen={() => onOpen(q)}
          />
        ))}
      </ul>
    </>
  );
}

/** One choice of a past question. Its explanation can rule it out, and it says why when it is tapped. */
function PastChoice({
  letter,
  is,
  children,
}: {
  letter: string;
  is: "right" | "missed" | undefined;
  children: ReactNode;
}) {
  const out = useRuledOut(letter);
  return (
    <li data-is={is} data-ink-choice={letter} data-ruled-out={out}>
      {children}
      <ChoiceGuide letter={letter} />
    </li>
  );
}

export function QuestionView({
  student,
  q,
  whole = isWhole(q) ? q : null,
  onRetry,
  marked,
  flags,
  named,
  ways,
  onMark,
  onStep,
  onSkill,
  calculator,
  ask,
  after,
}: {
  student: Student;
  q: Listed;
  /** It with its question's words: null until they are here (pastQuestions.ts). */
  whole?: Asked | null;
  /** Reads them again when they were not read. */
  onRetry?: () => void;
  marked: Marked;
  flags: boolean;
  /** Whether the page's own title already names this question (a phone): it is not said twice. */
  named: boolean;
  ways: Ways;
  onMark: (next: Marked) => void;
  /** Goes to the question before or after this one in the list it was opened from, if there is one. */
  onStep: { before?: () => void; after?: () => void };
  onSkill: (found: Found) => void;
  /** Takes the place where a bookmarked question's kept calculator puts its button. */
  calculator?: (slot: HTMLElement | null) => void;
  /** The ask bar at the foot of the explanation, and what goes under it (MistakeLogMore.tsx). */
  ask?: AskAbout;
  after?: ReactNode;
}) {
  const made = useGenerated(q.questionId ?? "");
  return (
    <>
      {ways.back && <BackIn back={ways.back} />}
      <header className={styles.qhead}>
        <div className={styles.head}>
          {!named && <h2>{numbered(q)}</h2>}
          <p className={styles.when}>
            {q.mode === "skill" ? MODES.skill : q.sessionName}, {dayName(student, q.day)}
            {/* admins only: a question the generator made (checked on the server) */}
            {q.questionId && made[q.questionId] && <GeneratedMark questionId={q.questionId} />}
          </p>
        </div>
        <div className={styles.tools}>
          <span ref={calculator} className={calc.calc} />
          {flags && (
            <button
              type="button"
              className={styles.tool}
              aria-label="Send to tutor"
              title={marked.flagged ? "Sent to your tutor" : "Send to tutor"}
              aria-pressed={marked.flagged}
              onClick={() => {
                // a flag keeps the question as a bookmark too
                onMark(
                  marked.flagged
                    ? { ...marked, flagged: false }
                    : { bookmarked: true, flagged: true }
                );
              }}
            >
              <Hand size={20} />
            </button>
          )}
          <button
            type="button"
            className={styles.tool}
            aria-label="Bookmark"
            title="Bookmark"
            aria-pressed={marked.bookmarked}
            onClick={() => {
              onMark(
                marked.bookmarked
                  ? { bookmarked: false, flagged: false }
                  : { ...marked, bookmarked: true }
              );
            }}
          >
            <Bookmark size={20} />
          </button>
          <button
            type="button"
            className={styles.tool}
            aria-label="Question before"
            disabled={!onStep.before}
            onClick={onStep.before}
          >
            <Chevron back />
          </button>
          <button
            type="button"
            className={styles.tool}
            aria-label="Question after"
            disabled={!onStep.after}
            onClick={onStep.after}
          >
            <Chevron />
          </button>
          {ways.close && <Close close={ways.close} />}
        </div>
      </header>
      {/* spoken when a step brings another question: the keyboard stays on the step's button */}
      <p className={styles.verdict} data-right={q.right} role="status">
        <span className="sr-only">{numbered(q)}. </span>
        <Mark right={q.right} />
        <b>{q.right ? "Correct" : whole && leftBlank(whole) ? "No answer" : "Missed"}</b>
        <span>{minSecWords(q.seconds)}</span>
        {q.fixed && (
          <span className={styles.since}>
            <Check />
            <Fixed />
          </span>
        )}
      </p>
      <button type="button" className={styles.skill} onClick={() => onSkill(q.found)}>
        {q.found.skill.name}
        <Chevron />
      </button>
      {whole ? (
        <QuestionBody q={whole} ask={ask} after={after} />
      ) : onRetry ? (
        <DidntLoad inline onRetry={onRetry} />
      ) : (
        <div aria-busy="true" />
      )}
    </>
  );
}

/** An exam takes a question with no answer; a choice question said "Missed" and showed no choice as theirs. */
const leftBlank = (q: Asked) => (q.sample.typed ? !q.sample.typed.given : q.picked < 0);

/** The question itself, the answers and the explanation. */
function QuestionBody({ q, ask, after }: { q: Asked; ask?: AskAbout; after?: ReactNode }) {
  const { sample } = q;
  // the math was right and only the typing cost the point (answer-box.ts)
  const typedNote = sample.typed && gradedNote(sample.typed.given, sample.typed.correct, q.right);
  const drawn = useDrawnChoices(sample.figure);
  // a math question looks as it does in the quiz: equations whole, division stacked
  const math = q.found.section === "Math";
  // the explanation is the quiz's own, and lights the question's words as it does there
  const { asked, review } = useMemo(() => questionOf(q), [q]);
  const explained = useExplainedQuestion(q.id, asked, review);
  const stages = explained?.guide.stages.length ? explained.guide.stages : null;
  return (
    <MathFractions.Provider value={math}>
      <ExplainedProvider value={explained}>
        {/* the question and its choices are one pane to the explanation, which lights both */}
        <div className={styles.lit} data-ink-pane="">
          <div>
            {/* the figure leads the words, as it does in the quiz */}
            {stages ? (
              <StagedFigure
                stages={stages}
                stop={Math.max(0, (explained?.stop ?? 1) - 1)}
                words={explained?.words}
              />
            ) : (
              sample.figure && <FigureSlot q={sample.figure} calculator={false} />
            )}
            <div className={styles.prompt} data-ink-block="passage">
              <MathText
                text={wordsOf(sample)}
                serializedFunctionLines={math}
                equationLines={math}
              />
            </div>
          </div>
          {sample.typed && (
            <ol className={styles.choices}>
              <li data-is={q.right ? "right" : "missed"}>
                <i>=</i>
                <span>{sample.typed.given || "No answer"}</span>
                <b>Your answer</b>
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
          {typedNote && <p className={styles.typedNote}>{typedNote}</p>}
          {drawn.grid ? (
            <FigureChoices
              choices={drawn.choices}
              selected={drawn.choices[q.picked]?.letter ?? null}
              submitted
              correctLetter={drawn.choices[sample.answer]?.letter}
              serializedFunctionLines={sample.figure?.subject === "math"}
              className={styles.figureChoices}
            />
          ) : (
            <ol className={styles.choices} hidden={sample.choices.length === 0}>
              {sample.choices.map((choice, i) => {
                const mine = i === q.picked;
                const answer = i === sample.answer;
                const table = drawn.choices[i]?.choice_table_data;
                return (
                  <PastChoice
                    key={i}
                    letter={"ABCD"[i]}
                    is={answer ? "right" : mine ? "missed" : undefined}
                  >
                    <i>{"ABCD"[i]}</i>
                    <span>
                      {table ? (
                        <QuestionTable
                          data={table}
                          ariaLabel={`Choice ${"ABCD"[i]} table`}
                          className="my-1 w-auto max-w-full shadow-none"
                        />
                      ) : (
                        <span data-choice-words="">
                          <span data-choice-marks="" className={styles.choiceMarks} />
                          <MathText text={choice} serializedFunctionLines={math} />
                        </span>
                      )}
                    </span>
                    {(mine || answer) && <b>{mine ? "Your answer" : "Right answer"}</b>}
                  </PastChoice>
                );
              })}
            </ol>
          )}
          <MarkLayer />
        </div>
        <Explanation q={asked} review={review} ask={ask} after={after} />
      </ExplainedProvider>
    </MathFractions.Provider>
  );
}
