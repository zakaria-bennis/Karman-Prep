"use client";
// The explanation beside the question, made of the portal's own parts: Homework's ring with the student's
// character, a serif title, small panes of glass, a task row tinted for its section with one Start.
import { motion } from "framer-motion";
import { useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import "@/app/dashboard/student/_portal/play/moods.css";
import { Buddy } from "@/app/dashboard/student/_portal/HomeworkBuddy";
import MathText from "@/components/learn/MathText";
import { useShellMotion } from "@/components/learn/quiz-shell/motion";
import { CalculatorWalk } from "@/components/learn/quiz-shell/explain/CalculatorWalk";
import { CHECKS, type Said } from "./content";
import { CheckIcon, TaskIcon } from "./icons";
import styles from "./panel.module.css";
import type { Way } from "./use-way";

const OUT = [0.16, 1, 0.3, 1] as const;
const R = 42;
const ROUND = 2 * Math.PI * R;
const LINES = [
  {
    line: "3\\cdot2\\cdot\\frac{9}{\\sqrt{3}}",
    why: "The short side, doubled for an edge, then three edges.",
  },
  { line: "18\\sqrt{3}", why: "The same number, so the answer is B." },
];

function Ring({ way }: { way: Way }) {
  const { reduced } = useShellMotion();
  return (
    <div className={styles.ring}>
      <svg viewBox="0 0 96 96" aria-hidden="true">
        <circle cx="48" cy="48" r={R} />
        <circle
          cx="48"
          cy="48"
          r={R}
          data-fill
          strokeDasharray={ROUND}
          strokeDashoffset={ROUND * (1 - way.full)}
          transform="rotate(-90 48 48)"
          opacity={way.full ? 1 : 0}
        />
      </svg>
      <motion.span
        key={`${way.step}-${way.mood}`}
        className={styles.face}
        data-mood={way.mood}
        initial={reduced ? false : { y: way.mood === "happy" ? 6 : 0 }}
        animate={reduced ? undefined : way.mood === "happy" ? { y: [6, -9, 0] } : { y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <Buddy size={96} cheer={0} />
      </motion.span>
    </div>
  );
}

function Verdict({ said, tone }: { said: Said; tone: "right" | "wrong" }) {
  return (
    <li>
      <span className={styles.letter} data-tone={tone}>
        {said.letter}
      </span>
      <span className={styles.words}>
        <b>
          <MathText text={said.name} />
        </b>
        <small>
          <MathText text={said.more} />
        </small>
      </span>
    </li>
  );
}

/** What is known so far: the three checks, or the lengths of the board. */
function Known({ way }: { way: Way }) {
  if (way.on === "reading")
    return (
      <ul className={styles.known} data-of="3">
        {CHECKS.map((c) => {
          const on = way.step === 3 || way.found.includes(c);
          return (
            <li key={c} data-on={on || undefined}>
              <CheckIcon of={c} size={34} />
              <span>{c}</span>
            </li>
          );
        })}
      </ul>
    );
  const done = way.step === 3;
  const facts: [string, string, boolean][] = [
    ["Height", "9", true],
    ["Short side", "3\\sqrt{3}", done],
    ["Edge", "6\\sqrt{3}", done],
    ["Perimeter", "18\\sqrt{3}", done],
  ];
  return (
    <ul className={styles.known} data-of="4">
      {facts.map(([name, value, on], i) => (
        <li
          key={name}
          data-on={on || undefined}
          style={{ transitionDelay: done ? `${i * 380}ms` : undefined }}
        >
          <small>{name}</small>
          <span className={styles.value}>
            <motion.b
              aria-hidden="true"
              initial={false}
              animate={{ opacity: on ? 0 : 0.35 }}
              transition={{ duration: 0.2, delay: done ? i * 0.38 : 0 }}
            >
              ?
            </motion.b>
            <motion.b
              aria-hidden={!on}
              initial={false}
              animate={{ opacity: on ? 1 : 0, y: on ? 0 : 6 }}
              transition={{ duration: 0.3, delay: done ? i * 0.38 : 0, ease: OUT }}
            >
              <MathText text={`\\(${value}\\)`} />
            </motion.b>
          </span>
        </li>
      ))}
    </ul>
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
  const count = on === "reading" ? `${way.found.length} of 3` : corner(way);
  const [keys, setKeys] = useState(false);
  const title =
    step === 0
      ? lesson.title
      : step === 3
        ? lesson.done
        : step === 2 && on === "reading"
          ? "Test it"
          : count;
  return (
    <div className={styles.stack}>
      <div className={styles.glass} data-tray={on === "math" || undefined}>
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
        {keys ? (
          <div className={styles.keys}>
            <CalculatorWalk lines={LINES} auto />
          </div>
        ) : (
          <div className={styles.body}>
            <header className={styles.head} data-alone={step === 0 || undefined}>
              <Ring way={way} />
              <div>
                <h4 key={title}>
                  <MathText text={title} />
                </h4>
                {step > 0 && (
                  <p key={way.cue} aria-live="polite">
                    <MathText text={way.cue} />
                  </p>
                )}
              </div>
            </header>
            {step === 0 ? (
              <ul className={styles.verdicts}>
                <Verdict said={lesson.yours} tone="wrong" />
                <Verdict said={lesson.right} tone="right" />
              </ul>
            ) : (
              <Known way={way} />
            )}
          </div>
        )}
      </div>

      {step === 3 ? (
        <div className={styles.task} data-kind="mixed">
          <TaskIcon of="again" />
          <span className={styles.words}>
            <b>Try one like it</b>
            <small>A new question, same idea</small>
          </span>
          <button type="button" className={kit.go}>
            Start
          </button>
        </div>
      ) : (
        <div className={styles.task} data-kind={on === "reading" ? "rw" : "math"}>
          <TaskIcon of={on} />
          <span className={styles.words}>
            <b>{lesson.task}</b>
            <small>{step === 0 ? "2 steps" : `Step ${step} of 2`}</small>
          </span>
          {step === 0 ? (
            <button
              type="button"
              className={kit.go}
              onClick={() => {
                setKeys(false);
                way.begin();
              }}
            >
              Start
            </button>
          ) : (
            <button type="button" className={kit.quiet} onClick={way.skip}>
              Skip
            </button>
          )}
        </div>
      )}
      <Ask />
    </div>
  );
}

const corner = (way: Way) => (way.step === 1 ? "Across from 9" : "The short side");
