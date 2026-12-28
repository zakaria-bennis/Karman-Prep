"use client";
// "Review every question" on the level check's result (LevelCheckReport.tsx). The two sections stand side
// by side as the score's own section cards do, each with how many were right and missed and one tile per
// question. A tile opens its question under them, whole and with its explanation; Previous and Next walk
// through all of them.
import { useEffect, useRef, useState } from "react";
import { ReviewedQuestion } from "@/components/learn/quiz-shell/ReviewedQuestion";
import x from "@/components/learn/exam/exam.module.css";
import type { RunView } from "@/lib/assembler/run-types";
import { useStill } from "@/lib/painting/useStill";
import { LEVEL_CHECK_WORDS as W, countsLine } from "./level-check-words";
import s from "./level-check.module.css";

/** Rows that come out even: 12 as two sixes, 10 as two fives. */
const perRow = (n: number) => (n % 6 === 0 ? 6 : 5);

function Mark({ right }: { right: boolean }) {
  return (
    <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
      <path d={right ? "M2 6.4L4.8 9.2L10 3.4" : "M2.7 2.7l6.6 6.6M9.3 2.7l-6.6 6.6"} />
    </svg>
  );
}

export function LevelCheckReview({ run }: { run: RunView }) {
  const still = useStill();
  const [openId, setOpenId] = useState<string | null>(null);
  const cards = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLElement>(null);
  const sections = run.sections.filter((section) => section.questions.length > 0);
  const all = sections.flatMap((section) =>
    section.questions.map((q, i) => {
      const review = run.reviews[q.id];
      return {
        q,
        number: i + 1,
        section: section.title,
        topic: section.topics[q.id],
        review,
        right: !!review?.isCorrect,
        verdict: review?.isCorrect ? W.right : review?.studentAnswer ? W.missed : W.blank,
      };
    })
  );
  const at = all.findIndex((one) => one.q.id === openId);
  const open = all[at];

  // the press is seen to do something: what opened is brought into view
  useEffect(() => {
    const el = openId ? pane.current : cards.current;
    el?.scrollIntoView({
      behavior: still ? "auto" : "smooth",
      block: openId ? "start" : "nearest",
    });
    if (openId) pane.current?.focus({ preventScroll: true });
  }, [openId, still]);

  return (
    <div className={s.review}>
      <div className={x.sections} ref={cards}>
        {sections.map((section) => {
          const mine = all.filter((one) => one.section === section.title);
          const right = mine.filter((one) => one.right).length;
          return (
            <div key={section.key} className={s.half}>
              <h2>{section.title}</h2>
              <p>{countsLine(right, mine.length)}</p>
              <ol style={{ "--per": perRow(mine.length) } as React.CSSProperties}>
                {mine.map((one) => (
                  <li key={one.q.id}>
                    <button
                      type="button"
                      className={s.tile}
                      data-right={one.right || undefined}
                      aria-pressed={one.q.id === openId}
                      aria-label={`${section.title}, question ${one.number}: ${one.verdict}`}
                      onClick={() => setOpenId(one.q.id === openId ? null : one.q.id)}
                    >
                      {one.number}
                      <Mark right={one.right} />
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          );
        })}
      </div>

      {open?.review && (
        <section
          ref={pane}
          tabIndex={-1}
          className={s.opened}
          aria-label={`${open.section}, question ${open.number}`}
        >
          <header>
            <h2>
              {open.section} {open.number}
            </h2>
            <p>
              <span className={s.verdict} data-right={open.right || undefined}>
                <Mark right={open.right} />
                {open.verdict}
              </span>
              {open.topic ? <span>{open.topic}</span> : null}
            </p>
          </header>
          <ReviewedQuestion key={open.q.id} q={open.q} number={open.number} review={open.review} />
          <div className={s.walk}>
            <button
              type="button"
              className={x.quiet}
              disabled={at === 0}
              onClick={() => setOpenId(all[at - 1].q.id)}
            >
              {W.previous}
            </button>
            <button
              type="button"
              className={x.quiet}
              disabled={at === all.length - 1}
              onClick={() => setOpenId(all[at + 1].q.id)}
            >
              {W.next}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
