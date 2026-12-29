"use client";
// Three ideas for the two small buttons of an answer, on the real quiz. ?idea=A|B|C
//   A  two rounded squares inside the answer, on its left, as tall as the answer
//   B  outside the answer, at its right, in words, as on the real test
//   C  not on the answers at all: one strip under them, with a letter for each answer
// The calculator button is drawn but sends nothing here.
import { useRef, useState, type ReactNode } from "react";
import { choiceScenes } from "@/lib/figures/engine/choices";
import { uprightChoiceTable } from "@/lib/question-bank/choice-table";
import type { StudentQuizQuestion } from "@/types/quiz";
import FigureView from "@/components/learn/figures/FigureView";
import MathText from "@/components/learn/MathText";
import QuestionTable from "@/components/learn/QuestionTable";
import s from "./ideas.module.css";

const IDEA = (new URLSearchParams(location.search).get("idea") ?? "A") as "A" | "B" | "C";

type Props = {
  q: StudentQuizQuestion;
  state: { answer: string | null; crossedOut: string[] };
  onPick(letter: string): void;
  onCross(letter: string): void;
};

/** The letter of the answer with a line through it: what the button will do to that answer. */
const Struck = ({ letter }: { letter: string }) => (
  <span className={s.struck} aria-hidden="true">
    {letter}
  </span>
);

const svg = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "aria-hidden": true } as const;

/** Back the way it came. */
const Back = () => (
  <svg {...svg} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M8.500 5L4 9.500 8.500 14" />
    <path d="M4 9.500h10a5 5 0 0 1 0 10H9.500" />
  </svg>
);

/** The quiz's own drawing: an arrow carrying the answer into a calculator. */
const Send = () => (
  <svg {...svg} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <path d="M1.500 12h7.500M6.200 9.200L9 12l-2.800 2.800" />
    <rect x="11.500" y="3.500" width="11" height="17" rx="2" />
    <path d="M14.200 7.200h5.600" />
    <path d="M14.500 11.500h.01M17 11.500h.01M19.500 11.500h.01M14.500 14.500h.01M17 14.500h.01M19.500 14.500h.01M14.500 17.500h.01M17 17.500h.01M19.500 17.500h.01" strokeWidth={2} />
  </svg>
);

export function Choices({ q, state, onPick, onCross }: Props) {
  const [peek, setPeek] = useState<string | null>(null);
  // just pressed: no preview again until the mouse has left the button
  const pressed = useRef(false);
  const math = q.subject === "math";
  const scenes = choiceScenes(q.answer_choices.map((c) => c.choice_figure_spec));
  const cards = q.answer_choices.some((c, i) => c.choice_table_data || scenes[i]);
  const isOut = (l: string) => state.crossedOut.includes(l);

  const cross = (letter: string, inside: ReactNode) => (
    <button
      type="button"
      className={s.cross}
      data-cross={letter}
      data-peek={(peek === letter && !isOut(letter)) || undefined}
      aria-pressed={isOut(letter)}
      aria-label={isOut(letter) ? `Bring back choice ${letter}` : `Cross out choice ${letter}`}
      onPointerEnter={(e) => e.pointerType === "mouse" && !pressed.current && setPeek(letter)}
      onPointerLeave={() => {
        pressed.current = false;
        setPeek(null);
      }}
      onClick={() => {
        pressed.current = true;
        setPeek(null);
        onCross(letter);
      }}
    >
      {inside}
    </button>
  );
  const calc = (letter: string, inside: ReactNode) =>
    math && (
      <button
        type="button"
        className={s.calc}
        data-calc={letter}
        aria-label={`Send choice ${letter} to the calculator`}
      >
        {inside}
      </button>
    );
  const pair = (letter: string) => (
    <div className={s.pair}>
      {cross(
        letter,
        isOut(letter) ? (
          <>
            <Back />
            <span className={s.word}>Undo</span>
          </>
        ) : (
          <>
            <Struck letter={letter} />
            <span className={s.word}>Cross out</span>
          </>
        )
      )}
      {calc(
        letter,
        <>
          <Send />
          <span className={s.word}>Calculator</span>
        </>
      )}
    </div>
  );

  return (
    <div className={s.root} data-idea={IDEA} data-cards={cards || undefined} data-math={math || undefined}>
      {IDEA === "B" && !cards && (
        <div className={s.heads} aria-hidden="true">
          <span>Cross out</span>
          {math && <span>Calculator</span>}
        </div>
      )}
      <div role="radiogroup" aria-label="Answer choices" className={s.list}>
        {q.answer_choices.map((c, i) => {
          const letter = c.letter as string;
          const out = isOut(letter);
          return (
            <div
              key={letter}
              className={s.row}
              data-ink-choice={letter}
              data-out={out || undefined}
              data-peek={(peek === letter && !out) || undefined}
              data-picked={state.answer === letter || undefined}
            >
              <div className={s.card}>
                <button
                  type="button"
                  role="radio"
                  className={s.pick}
                  aria-checked={state.answer === letter}
                  aria-label={`Choice ${letter}${out ? ", crossed out" : ""}`}
                  disabled={out}
                  onClick={() => onPick(letter)}
                />
                {IDEA === "A" && pair(letter)}
                <span className={s.badge}>{letter}</span>
                {c.choice_table_data ? (
                  <span className={s.drawn}>
                    <QuestionTable
                      data={uprightChoiceTable(c.choice_table_data)}
                      ariaLabel={`Choice ${letter} data table`}
                      className="mx-auto my-0 block w-fit max-w-full shadow-none"
                    />
                    <i className={s.slash} />
                  </span>
                ) : scenes[i] ? (
                  <span className={s.drawn}>
                    {scenes[i]!.map((scene, k) => (
                      <FigureView key={k} scene={scene} className="block h-auto w-full" />
                    ))}
                    <i className={s.slash} />
                  </span>
                ) : (
                  <span className={s.text}>
                    <span className={s.words} data-words="">
                      <MathText text={c.choice_text} serializedFunctionLines={math} />
                    </span>
                  </span>
                )}
              </div>
              {IDEA === "B" && pair(letter)}
            </div>
          );
        })}
      </div>
      {IDEA === "C" && (
        <div className={s.strip}>
          <div className={s.group}>
            <span className={s.label}>Cross out</span>
            {q.answer_choices.map((c) => (
              <span key={c.letter} className={s.slot}>
                {cross(
                  c.letter,
                  <>
                    <Struck letter={c.letter} />
                    {isOut(c.letter) && <span className={s.word}>Undo</span>}
                  </>
                )}
              </span>
            ))}
          </div>
          {math && (
            <div className={s.group}>
              <span className={s.label}>
                <Send />
                Calculator
              </span>
              {q.answer_choices.map((c) => (
                <span key={c.letter} className={s.slot}>
                  {calc(c.letter, c.letter)}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
