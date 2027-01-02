"use client";
// What the portal says when something did not go through: a pill of glass over the page, above the phone's
// bar. It leaves by itself, or at a press.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import { staysFor, unsay, useSaid } from "./say";
import { STILL } from "./shellMotion";
import styles from "./said.module.css";

export default function Said({ still }: { still: boolean }) {
  const said = useSaid();
  useEffect(() => {
    if (!said) return;
    const t = window.setTimeout(unsay, staysFor(said.text));
    return () => window.clearTimeout(t);
  }, [said]);
  const overQuiz = !!said && !!document.querySelector("[data-quiz-shell]");
  // the live region stays in the page, so a screen reader hears each sentence that comes into it
  return (
    <div className={styles.place} role="alert" data-over-quiz={overQuiz || undefined}>
      <AnimatePresence mode="wait" initial={false}>
        {said && (
          <motion.button
            key={said.nth}
            type="button"
            className={styles.said}
            aria-label={`${said.text} Close`}
            onClick={unsay}
            initial={still ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={still ? { opacity: 0, transition: STILL } : { opacity: 0, y: 8 }}
            transition={still ? STILL : { type: "spring", duration: 0.35, bounce: 0.15 }}
          >
            {said.text}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
