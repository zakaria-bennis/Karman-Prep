"use client";
// The opening of the free practice test page: one hard question, answered before any account (founder,
// 2026-12-24, option B). The question is in the page as it arrives. Tapping an answer opens the student's
// own quiz screen over the valley with that answer picked (FreeQuiz.tsx), where it is submitted and
// explained. The quiz is fetched when a hand comes near the answers, so the page's words never wait for it.
import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { track } from "@/lib/analytics/client";
import { FREE_TEST as W } from "@/lib/marketing/free-test-copy";
import { FREE_ANSWER, FREE_QUESTION } from "@/lib/free-test/question";
import type { FreeQuizProps } from "./FreeQuiz";
import { Maths } from "./Maths";

const loadQuiz = () => import("./FreeQuiz");
const HASH = "#question";

export default function TryQuestion() {
  const [Quiz, setQuiz] = useState<ComponentType<FreeQuizProps> | null>(null);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [answered, setAnswered] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [failed, setFailed] = useState(false);
  const from = useRef<HTMLElement | null>(null);
  const table = FREE_QUESTION.figure_table_data!;

  useEffect(() => track("form_step", { form: "free_test", step: "question", kind: "view" }), []);

  // the phone's Back button leaves the question, not the page
  useEffect(() => {
    if (!open) return;
    const back = () => {
      setOpen(false);
      requestAnimationFrame(() => from.current?.focus({ preventScroll: true }));
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [open]);

  async function show(letter: string, el: HTMLElement) {
    if (waiting) return;
    from.current = el;
    if (!answered) setPicked(letter);
    setFailed(false);
    setWaiting(true);
    try {
      const { default: Loaded } = await loadQuiz();
      setQuiz(() => Loaded);
      window.history.pushState(window.history.state, "", HASH);
      setOpen(true);
      track("form_step", { form: "free_test", step: "question", kind: "next" });
    } catch {
      setFailed(true);
    } finally {
      setWaiting(false);
    }
  }
  const answer = useCallback((letter: string) => {
    setPicked(letter);
    setAnswered(letter);
    const value = letter === FREE_ANSWER ? "right" : "wrong";
    track("form_step", { form: "free_test", step: "answer", kind: "choice", value });
  }, []);
  const ahead = () => void loadQuiz().catch(() => undefined);

  return (
    <div className="ftq" onPointerEnter={ahead} onFocus={ahead} onTouchStart={ahead}>
      <div className="fpt-glass ftq-p ftq-fig">
        <table>
          <thead>
            <tr>
              {table.header_row!.map((h) => (
                <th scope="col" key={h}>
                  <Maths text={h} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row[0]}>
                {row.map((v, i) => (
                  <td key={i}>{v.replace("-", "−")}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="fpt-glass ftq-p">
        <span className="ftq-no" aria-label={W.question}>
          1
        </span>
        <p className="ftq-stem">
          <Maths text={FREE_QUESTION.question_text} />
        </p>
        <ol aria-label={W.choices} aria-busy={waiting || undefined}>
          {FREE_QUESTION.answer_choices.map((c) => (
            <li key={c.letter}>
              <button
                type="button"
                data-on={picked === c.letter || undefined}
                data-mark={
                  !answered
                    ? undefined
                    : c.letter === FREE_ANSWER
                      ? "right"
                      : c.letter === answered
                        ? "wrong"
                        : undefined
                }
                onClick={(e) => void show(c.letter, e.currentTarget)}
              >
                <i>{c.letter}</i>
                <Maths text={c.choice_text} />
              </button>
            </li>
          ))}
        </ol>
        {answered ? (
          <button
            type="button"
            className="ftq-again"
            onClick={(e) => void show(answered, e.currentTarget)}
          >
            {W.again}
          </button>
        ) : null}
        {failed ? (
          <p className="ftq-failed" role="alert">
            {W.failed}
          </p>
        ) : null}
      </div>
      {open && Quiz && picked ? (
        <Quiz
          picked={picked}
          answered={answered}
          onAnswer={answer}
          onExit={() => window.history.back()}
        />
      ) : null}
    </div>
  );
}
