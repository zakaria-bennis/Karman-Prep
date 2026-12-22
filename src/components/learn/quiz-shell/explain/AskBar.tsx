"use client";
// One text bar at the foot of the explanation, "Ask about this question" (founder, 2026-12-22). Answers
// come in above it, in two or three sentences, written out word by word the first time they are seen.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import MathText from "../../MathText";
import { raisePowers } from "@/lib/quiz/tidy-math";
import { useShellMotion } from "../motion";
import type { AskAbout } from "./ask-state";
import styles from "./ask.module.css";

/** The most a question may hold (question-ask/model.ts MAX_ASK). */
const MOST = 400;

function Answer({ text, fresh }: { text: string; fresh: boolean }) {
  const { reduced } = useShellMotion();
  if (!fresh || reduced || /[\\$]/.test(text)) return <MathText text={raisePowers(text)} />;
  return (
    <>
      {raisePowers(text)
        .split(/(?<=\s)/)
        .map((word, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18, delay: i * 0.028, ease: "easeOut" }}
          >
            {word}
          </motion.span>
        ))}
    </>
  );
}

export function AskBar({ about }: { about: AskAbout }) {
  const [words, setWords] = useState("");
  const { reduced } = useShellMotion();
  const id = useId();
  const end = useRef<HTMLDivElement>(null);
  const spent = about.left === 0;

  // a question that did not go through is put back, to send again
  useEffect(() => {
    if (about.failed) setWords((w) => w || about.failed || "");
  }, [about.failed]);

  // what was just asked, and its answer, come into sight above the bar
  const count = about.turns.length;
  const seen = useRef(count);
  useEffect(() => {
    if (count > seen.current || about.asking)
      end.current?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
    seen.current = count;
  }, [count, about.asking, reduced]);

  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!words.trim() || about.asking) return;
    about.ask(words);
    setWords("");
  };
  const arrive = reduced ? {} : { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 } };
  return (
    <>
      {(count > 0 || about.asking) && (
        <div className={styles.talk} role="log" aria-label="Questions about this question">
          {about.turns.map((t, i) => (
            <motion.p
              key={i}
              className={t.from === "student" ? styles.asked : styles.said}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              {...(i >= seen.current ? arrive : {})}
            >
              <span className={styles.srOnly}>
                {t.from === "student" ? "You asked: " : "Karman: "}
              </span>
              {t.from === "student" ? t.text : <Answer text={t.text} fresh={about.fresh === i} />}
            </motion.p>
          ))}
          {about.asking && (
            <p className={styles.waiting} role="status" aria-label="Karman is answering">
              <i />
              <i />
              <i />
            </p>
          )}
          <div ref={end} className={styles.end} />
        </div>
      )}
      <div className={styles.dock}>
        {about.failed && !about.asking && (
          <p className={styles.problem} role="alert">
            That did not go through. Try again.
          </p>
        )}
        {spent ? (
          <p className={styles.spent} role="status">
            No questions left today
          </p>
        ) : (
          <form className={styles.bar} onSubmit={send}>
            <label htmlFor={`${id}-ask`} className={styles.srOnly}>
              Ask about this question
            </label>
            <input
              id={`${id}-ask`}
              value={words}
              maxLength={MOST}
              placeholder="Ask about this question"
              autoComplete="off"
              enterKeyHint="send"
              onChange={(e) => setWords(e.target.value)}
              // the quiz's own keys (letters pick an answer, arrows turn the page) are not for here
              onKeyDown={(e) => e.stopPropagation()}
            />
            {about.left !== null && about.left <= 3 && !words && (
              <span className={styles.left}>{about.left} left today</span>
            )}
            <AnimatePresence initial={false}>
              {words.trim() && (
                <motion.button
                  type="submit"
                  aria-label="Ask"
                  aria-busy={about.asking || undefined}
                  disabled={about.asking}
                  initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
                  </svg>
                </motion.button>
              )}
            </AnimatePresence>
          </form>
        )}
      </div>
    </>
  );
}
