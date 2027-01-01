"use client";
/*
 * What happened on one assignment, in three lists: the questions the class missed, the students who are
 * done with each of their answers as a square, and the students who are not. Pressing a missed square
 * opens that question; opening a question shows who picked what. A full-length test has the class by
 * Domain and its scores instead.
 */
import { AnimatePresence, motion } from "framer-motion";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import MathText from "@/components/learn/MathText";
import { splitMathText } from "@/components/learn/math-segments";
import { plainMath } from "@/lib/calculator-transfer/describe";
import { MathFractions } from "@/components/learn/math-fractions-context";
import { OPEN, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { count, outOf, pct } from "@/components/portal-kit/format";
import { Empty, Meter } from "@/components/portal-kit/kit";
import type { ReviewQuestion, TestReview } from "@/lib/school/review";
import { Chevron, Who } from "./bits";
import { holdTop } from "./holdTop";
import { Question } from "./Question";
import { Tray } from "./Tray";
import { useCalm } from "./useCalm";
import r from "./review.module.css";
import s from "./school.module.css";

export interface Doer {
  seatId: string;
  name: string;
  firstName: string;
  done: boolean;
  line: string;
  right: number | null;
  marks: { question: string; right: boolean }[];
  score: { total: number; reading: number; math: number } | null;
}

type Shown = "missed" | "done" | "not";

export function Review({
  doers,
  questions,
  domains,
  test,
}: {
  doers: Doer[];
  questions: ReviewQuestion[];
  domains: TestReview["domains"];
  test: boolean;
}) {
  const still = useCalm();
  const box = useRef<HTMLDivElement>(null);
  const done = doers.filter((d) => d.done);
  const not = doers.filter((d) => !d.done);
  const [shown, setShown] = useState<Shown>(
    questions.length || domains.length ? "missed" : not.length ? "not" : "done"
  );
  const [open, setOpen] = useState<string | null>(null);
  const known = new Set(questions.map((q) => q.id));
  const nameOf = new Map(doers.map((d) => [d.seatId, d.firstName]));
  const goTo = (id: string) => {
    // the square goes with its list: the keyboard goes on from the question it opened
    flushSync(() => {
      setShown("missed");
      setOpen(id);
    });
    const question = box.current?.querySelector(`[data-q="${id}"]`);
    question?.querySelector("button")?.focus({ preventScroll: true });
    // once it is open, it is brought into view
    window.setTimeout(() => question?.scrollIntoView({ block: "nearest" }), 320);
  };

  return (
    <>
      <Tray
        label="Show"
        id="review"
        options={[
          {
            id: "missed",
            label: test ? "Domains" : "Missed questions",
            count: test ? undefined : questions.length,
          },
          { id: "done", label: "Done", count: done.length },
          { id: "not", label: "Not yet", count: not.length },
        ]}
        value={shown}
        onChange={setShown}
      />
      <div className={s.scroll} ref={box}>
        <motion.div
          key={shown}
          initial={still ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={still ? STILL : { duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        >
          {shown === "missed" && test && (
            <>
              {domains.length ? (
                <ul className={r.domains}>
                  {[...domains]
                    .sort((a, b) => a.right / a.total - b.right / b.total)
                    .map((d) => (
                      <li key={d.name}>
                        <b>{d.name}</b>
                        <Meter
                          value={d.right / d.total}
                          label={`${d.name}: ${outOf(d.right, d.total)} right`}
                        />
                        <span>{pct(d.right / d.total)}</span>
                      </li>
                    ))}
                </ul>
              ) : (
                <Empty title="No scores yet">The class by area, once someone finishes.</Empty>
              )}
            </>
          )}

          {shown === "missed" && !test && (
            <>
              {questions.length ? (
                <ul className={r.questions}>
                  {questions.map((q) => {
                    const on = open === q.id;
                    return (
                      <li key={q.id} data-q={q.id} data-open={on || undefined}>
                        <button
                          type="button"
                          className={r.question}
                          aria-expanded={on}
                          aria-label={heard(q)}
                          onClick={(e) => {
                            if (open && !on) holdTop(e.currentTarget);
                            setOpen(on ? null : q.id);
                          }}
                        >
                          <span className={r.many}>
                            <b>{q.missed.length}</b>
                            <small>of {q.asked}</small>
                          </span>
                          <span className={r.stem}>
                            {q.skill && <small>{q.skill}</small>}
                            <MathFractions.Provider value={false}>
                              <span>
                                <MathText text={asked(q.sample.prompt)} />
                              </span>
                            </MathFractions.Provider>
                          </span>
                          <Chevron down />
                        </button>
                        <AnimatePresence initial={false}>
                          {on && (
                            <motion.div
                              className={r.opened}
                              initial={still ? false : { height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={still ? undefined : { height: 0, opacity: 0 }}
                              transition={still ? STILL : OPEN}
                            >
                              <Question q={q} nameOf={nameOf} />
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <Empty title={done.length ? "Nothing missed" : "Nobody is done yet"}>
                  {done.length
                    ? undefined
                    : "The questions they miss show here, the most missed first."}
                </Empty>
              )}
            </>
          )}

          {shown === "done" && (
            <>
              {done.length ? (
                <ul className={r.doers}>
                  {[...done]
                    .sort(
                      (a, b) =>
                        (b.score?.total ?? 0) - (a.score?.total ?? 0) ||
                        (a.right ?? 99) - (b.right ?? 99)
                    )
                    .map((d) => (
                      <li key={d.seatId}>
                        <Who name={d.name} />
                        <span className={s.rowText}>
                          <b>{d.name}</b>
                          <small>{d.line}</small>
                        </span>
                        {d.marks.length > 0 && (
                          <span className={r.marks}>
                            {d.marks.map((m, i) =>
                              !m.right && known.has(m.question) ? (
                                <button
                                  key={i}
                                  type="button"
                                  data-right="false"
                                  aria-label={`Question ${i + 1}, missed. Open it`}
                                  onClick={() => goTo(m.question)}
                                />
                              ) : (
                                <i
                                  key={i}
                                  data-right={m.right}
                                  role="img"
                                  aria-label={`Question ${i + 1}, ${m.right ? "right" : "missed"}`}
                                />
                              )
                            )}
                          </span>
                        )}
                        <span className={r.end}>
                          {d.score ? (
                            <>
                              <b>{count(d.score.total)}</b>
                              <small>
                                {d.score.reading} and {d.score.math}
                              </small>
                            </>
                          ) : (
                            d.right !== null && (
                              <>
                                <b>{d.right}</b>
                                <small>of {d.marks.length}</small>
                              </>
                            )
                          )}
                        </span>
                      </li>
                    ))}
                </ul>
              ) : (
                <Empty title="Nobody yet" />
              )}
            </>
          )}

          {shown === "not" && (
            <>
              {not.length ? (
                <ul className={r.doers}>
                  {not.map((d) => (
                    <li key={d.seatId}>
                      <Who name={d.name} />
                      <span className={s.rowText}>
                        <b>{d.name}</b>
                        <small>{d.line}</small>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="Everyone is done" />
              )}
            </>
          )}
        </motion.div>
      </div>
    </>
  );
}

/** A closed row read out: how many missed it, its skill and what it asks, its math written out. */
const heard = (q: ReviewQuestion): string =>
  [
    `${outOf(q.missed.length, q.asked)} missed this`,
    q.skill,
    splitMathText(asked(q.sample.prompt), false, true, true)
      .map((x) => (x.kind === "text" ? x.value : plainMath(x.latex)))
      .join(""),
  ]
    .filter(Boolean)
    .join(". ");

/** What a question asks, for its closed row: its last paragraph (the line the student answers) as one
 *  run of words, an equation on a line of its own included. */
const asked = (prompt: string): string =>
  (
    prompt
      .split(/\n{2,}/)
      .filter((x) => x.trim())
      .at(-1) ?? prompt
  )
    .replace(/\$\$/g, "$")
    .replace(/\s*\n\s*/g, " ");
