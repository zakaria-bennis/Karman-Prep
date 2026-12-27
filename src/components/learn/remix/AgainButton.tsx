"use client";
// "Try one like it", last under an explanation and always in reach (founder, 2026-12-23): a reverse card that
// turns over, and the new question is on the other side. RemixButton knows what state it is in.
import { motion } from "framer-motion";
import { useState } from "react";
import { useStill } from "@/lib/painting/useStill";
import styles from "./remix.module.css";

export type AgainState = "idle" | "again" | "busy" | "writing" | "ready" | "error";

const WORDS: Record<AgainState, [string, string]> = {
  idle: ["Try one like it", "A new question, same idea"],
  again: ["Another one like it", "A new question, same idea"],
  busy: ["Try one like it", "A new question, same idea"],
  writing: ["Writing you a new one", "Keep going. The question waits here and in your mistakes"],
  ready: ["Your new question", "Same idea, new question"],
  error: ["That didn’t work", "Try again"],
};

function Card() {
  return (
    <svg viewBox="0 0 40 48" width={36} height={43} aria-hidden="true">
      <rect x="4" y="3" width="32" height="42" rx="6" fill="#22c36b" />
      <rect
        x="4"
        y="3"
        width="32"
        height="42"
        rx="6"
        fill="none"
        stroke="rgb(255 255 255 / 0.85)"
        strokeWidth="1.5"
      />
      <g fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 26V20a5 5 0 0 1 5-5h9M21.500 9.500 27 15l-5.500 5.500" />
        <path d="M28 22v6a5 5 0 0 1-5 5h-9M18.500 38.500 13 33l5.500-5.500" />
      </g>
    </svg>
  );
}

export function AgainButton({
  state,
  onPress,
}: {
  state: AgainState;
  onPress(from: HTMLButtonElement): void;
}) {
  const still = useStill();
  const [flips, setFlips] = useState(0);
  const waiting = state === "writing" || state === "busy";
  const [name, says] = WORDS[state];
  return (
    <div aria-live="polite" className={styles.place}>
      <button
        type="button"
        className={styles.again}
        data-ready={state === "ready" || undefined}
        aria-busy={waiting || undefined}
        onClick={(e) => {
          if (waiting) return;
          setFlips((n) => n + 1);
          onPress(e.currentTarget);
        }}
      >
        <motion.span
          className={styles.card}
          initial={false}
          // it keeps turning, slowly, for as long as the question is being written
          animate={
            state === "writing" && !still
              ? { rotateY: [flips * 180, flips * 180 + 360], rotateZ: 9 }
              : { rotateY: still ? 0 : flips * 180, rotateZ: 9 }
          }
          transition={
            state === "writing" && !still
              ? { duration: 2.4, ease: "easeInOut", repeat: Infinity }
              : { duration: 0.5, ease: [0.16, 1, 0.3, 1] }
          }
        >
          <Card />
        </motion.span>
        <span className={styles.words}>
          <b>{name}</b>
          <small>{says}</small>
        </span>
      </button>
    </div>
  );
}
