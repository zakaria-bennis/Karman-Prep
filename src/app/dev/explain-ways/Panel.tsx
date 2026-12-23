"use client";
// The explanation beside the question. It opens on why they missed it and how to solve it; the choices
// already show which one is right. The hands-on part is one row under it, and happens on the question itself.
import { motion } from "framer-motion";
import { useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import MathText from "@/components/learn/MathText";
import { CalculatorWalk } from "@/components/learn/quiz-shell/explain/CalculatorWalk";
import { CHECKS, ROWS, type On } from "./content";
import { CheckIcon, TaskIcon } from "./icons";
import styles from "./panel.module.css";
import type { Way } from "./use-way";

const OUT = [0.16, 1, 0.3, 1] as const;
const LINES = [
  {
    line: "3\\cdot2\\cdot\\frac{9}{\\sqrt{3}}",
    why: "This doubles the short side to get a full side, then multiplies by the three sides.",
  },
  {
    line: "18\\sqrt{3}",
    why: "Choice B gives the same number, so it's the answer.",
  },
];

/** The solution, row by row. While the student works on the figure, what is not found yet is a "?". */
function Rows({ on, known }: { on: On; known: boolean }) {
  return (
    <dl className={styles.rows} data-on={on}>
      {ROWS[on].map(({ name, is }, i) => (
        <div key={name}>
          <dt>{name}</dt>
          <motion.dd
            key={String(known)}
            initial={known ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: i * 0.12, ease: OUT }}
          >
            {known ? <MathText text={is} /> : "?"}
          </motion.dd>
        </div>
      ))}
    </dl>
  );
}

function Checks({ way }: { way: Way }) {
  return (
    <ul className={styles.known}>
      {CHECKS.map((c) => (
        <li key={c} data-on={way.found.includes(c) || undefined}>
          <CheckIcon of={c} size={30} />
          <span>{c}</span>
        </li>
      ))}
    </ul>
  );
}

const STEPS = {
  reading: ["", "Find three reasons", "Test your answer"],
  math: ["", "Find the angle across from 9", "Find the short side"],
};

/** What the student is doing on the question right now. */
function Doing({ way }: { way: Way }) {
  return (
    <>
      <section>
        <h5>{STEPS[way.on][way.step]}</h5>
        <p key={way.cue} className={styles.cue} aria-live="polite">
          <MathText text={way.cue} />
        </p>
      </section>
      {way.on === "reading" ? <Checks way={way} /> : <Rows on={way.on} known={false} />}
    </>
  );
}

function Ask() {
  const [text, setText] = useState("");
  return (
    <form className={styles.ask} onSubmit={(e) => e.preventDefault()}>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.stopPropagation()}
        placeholder="Ask about this question"
        aria-label="Ask about this question"
      />
      <button type="submit" aria-label="Ask" disabled={!text.trim()}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M12 19V5.500M6 11.500l6-6 6 6" />
        </svg>
      </button>
    </form>
  );
}

export function Panel({ way }: { way: Way }) {
  const { step, lesson, on } = way;
  const [keys, setKeys] = useState(false);
  const doing = step === 1 || step === 2;
  const start = () => {
    setKeys(false);
    way.begin();
  };
  return (
    <div className={styles.stack} data-keys={keys || undefined}>
      <div className={styles.glass}>
        <header className={styles.head}>
          <h4>Explanation</h4>
          {on === "math" && (
            <div className={styles.tray} role="group" aria-label="Ways to solve it">
              {[false, true].map((k) => (
                <button
                  key={String(k)}
                  type="button"
                  aria-pressed={keys === k}
                  onClick={() => setKeys(k)}
                >
                  {keys === k && (
                    <motion.i
                      layoutId="way-lens"
                      transition={{ type: "spring", stiffness: 520, damping: 42 }}
                    />
                  )}
                  <span>{k ? "Calculator" : "By hand"}</span>
                </button>
              ))}
            </div>
          )}
        </header>
        {keys ? (
          <div className={styles.keys}>
            <CalculatorWalk lines={LINES} auto />
          </div>
        ) : (
          <div className={styles.body} key={doing ? "doing" : "read"}>
            {doing ? (
              <Doing way={way} />
            ) : (
              <>
                {step === 3 && (
                  <section>
                    <h5>Next time</h5>
                    <p>
                      <MathText text={lesson.carry} />
                    </p>
                  </section>
                )}
                <section>
                  <h5>Why {lesson.yours.letter} is wrong</h5>
                  <p>
                    <MathText text={lesson.yours.why} />
                  </p>
                </section>
                <section>
                  <h5>How to solve it</h5>
                  <p>
                    <MathText text={lesson.how} />
                  </p>
                  <Rows on={on} known />
                  <p>
                    <MathText text={lesson.so} />
                  </p>
                </section>
                <p className={styles.others}>
                  You can also tap {on === "reading" ? "B or D" : "A or C"} to see why it
                  doesn&apos;t work.
                </p>
              </>
            )}
          </div>
        )}
      </div>

      <div
        className={styles.task}
        data-doing={doing || undefined}
        data-kind={step === 3 ? "mixed" : on === "reading" ? "rw" : "math"}
      >
        <TaskIcon of={step === 3 ? "again" : on} />
        <span className={styles.words}>
          <b>{step === 3 ? "Try one like it" : lesson.task}</b>
          <small>
            {step === 3
              ? "A new question, same idea"
              : doing
                ? `Step ${step} of 2`
                : "2 quick steps"}
          </small>
        </span>
        {doing ? (
          <button type="button" className={kit.quiet} onClick={way.skip}>
            Skip
          </button>
        ) : (
          <button type="button" className={kit.go} onClick={step === 0 ? start : undefined}>
            Start
          </button>
        )}
      </div>
      <Ask />
    </div>
  );
}
