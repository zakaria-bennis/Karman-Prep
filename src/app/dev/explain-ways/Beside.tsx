"use client";
// Where the words go, which is what differs: 1, a panel that says one thing at a time; 2, a conversation;
// 3, a small bar under the question, with no panel at all.
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import MathText from "@/components/learn/MathText";
import { CalculatorWalk } from "@/components/learn/quiz-shell/explain/CalculatorWalk";
import ask from "@/components/learn/quiz-shell/explain/ask.module.css";
import { Tiles } from "./OnQuestion";
import styles from "./ways.module.css";
import type { Way } from "./use-way";

const EASE = [0.16, 1, 0.3, 1] as const;
const LINES = [
  { line: "9\\div\\sqrt{3}", why: "The short side, about 5.2." },
  {
    line: "3\\cdot2\\cdot\\frac{9}{\\sqrt{3}}",
    why: "Double it for a full edge, then three edges.",
  },
  { line: "18\\sqrt{3}", why: "The same number, so B is right." },
];

function AskLine({ way, onAnswer }: { way: Way; onAnswer?: (q: string) => void }) {
  const [text, setText] = useState("");
  const [said, setSaid] = useState<string | null>(null);
  return (
    <>
      {said && (
        <div className={ask.talk}>
          <p className={ask.asked}>{said}</p>
          <p>
            <MathText text={reply(way)} />
          </p>
        </div>
      )}
      <form
        className={ask.bar}
        onSubmit={(e) => {
          e.preventDefault();
          const q = text.trim();
          if (!q) return;
          setText("");
          if (onAnswer) onAnswer(q);
          else setSaid(q);
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder="Ask about this question"
          aria-label="Ask about this question"
        />
      </form>
    </>
  );
}
const reply = (way: Way) =>
  way.on === "math"
    ? "Think of it by size. The side across from \\(30^\\circ\\) has to be the shortest one, so 9 has to get smaller."
    : "Ask what the answer would have to explain. If it leaves out one of her three checks, it isn't the main idea.";

function After({ way, small }: { way: Way; small?: boolean }) {
  const [open, setOpen] = useState<"calc" | "new" | null>(null);
  return (
    <>
      <div className={styles.after} data-small={small || undefined}>
        <button type="button" onClick={() => setOpen(open === "new" ? null : "new")}>
          Try one like it
        </button>
        {way.on === "math" && (
          <button
            type="button"
            aria-expanded={open === "calc"}
            onClick={() => setOpen(open === "calc" ? null : "calc")}
          >
            On the calculator
          </button>
        )}
      </div>
      {open === "new" && <p className={styles.soft}>A new question on the same idea opens here.</p>}
      {open === "calc" && (
        <div className={styles.calc}>
          <CalculatorWalk lines={LINES as never} />
        </div>
      )}
    </>
  );
}

export function Panel({ way }: { way: Way }) {
  const { step, lesson, cue } = way;
  return (
    <div className={styles.panel}>
      {step === 0 ? (
        <>
          <p className={styles.answer}>
            <MathText text={lesson.answer} />
          </p>
          <div className={styles.reason}>
            <h4>Your answer</h4>
            <p>
              <MathText text={lesson.notYours} />
            </p>
          </div>
          <div className={styles.reason}>
            <h4>The right one</h4>
            <p>
              <MathText text={lesson.why} />
            </p>
          </div>
          <button type="button" className={styles.start} onClick={way.begin}>
            {lesson.invite}
          </button>
        </>
      ) : (
        <>
          <motion.p
            key={cue}
            className={styles.cue}
            aria-live="polite"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
          >
            <MathText text={cue} />
          </motion.p>
          {step < 3 ? (
            <button type="button" className={styles.skip} onClick={way.skip}>
              Skip
            </button>
          ) : (
            <After way={way} />
          )}
        </>
      )}
      {(step === 0 || step === 3) && <AskLine way={way} />}
    </div>
  );
}

export function Thread({ way }: { way: Way }) {
  const end = useRef<HTMLDivElement>(null);
  const count = way.log.length;
  useEffect(() => {
    if (count > 2) end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [count]);
  return (
    <div className={styles.thread}>
      {way.log.map((l, i) => (
        <motion.p
          key={i}
          className={l.who === "you" ? styles.you : styles.tutor}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.3,
            delay: l.who === "you" ? 0 : i < 2 ? 0.2 + i * 0.5 : 0.35,
            ease: EASE,
          }}
        >
          <MathText text={l.text} />
        </motion.p>
      ))}
      <div className={styles.foot}>
        {way.step === 0 && (
          <div className={styles.after}>
            <button type="button" onClick={way.begin}>
              {way.lesson.invite}
            </button>
          </div>
        )}
        {(way.step === 1 || way.step === 2) && (
          <button type="button" className={styles.skip} onClick={way.skip}>
            Skip
          </button>
        )}
        {way.step === 3 && <After way={way} />}
        <AskLine
          way={way}
          onAnswer={(q) => {
            way.post({ who: "you", text: q });
            window.setTimeout(() => way.post({ who: "tutor", text: reply(way) }), 900);
          }}
        />
      </div>
      <div ref={end} />
    </div>
  );
}

export function Dock({ way }: { way: Way }) {
  const [asking, setAsking] = useState(false);
  const { step } = way;
  return (
    <motion.div
      className={styles.dock}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.3, ease: EASE }}
    >
      <p aria-live="polite">
        <MathText text={step === 0 ? way.lesson.why : way.cue} />
      </p>
      <div className={styles.dockRow}>
        {step === 0 && (
          <div className={styles.after}>
            <button type="button" onClick={way.begin}>
              {way.lesson.invite}
            </button>
          </div>
        )}
        {(step === 1 || step === 2) && (
          <button type="button" className={styles.skip} onClick={way.skip}>
            Skip
          </button>
        )}
        {way.on === "math" && step === 2 && <Tiles way={way} />}
        {step === 3 && <After way={way} small />}
        <button
          type="button"
          className={styles.skip}
          aria-expanded={asking}
          onClick={() => setAsking((a) => !a)}
        >
          Ask
        </button>
      </div>
      {asking && <AskLine way={way} />}
    </motion.div>
  );
}
