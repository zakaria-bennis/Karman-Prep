"use client";
// The one question Karman asks before a student leaves something timed: the level check, an exam's module, a
// time trial's round. It stands in the middle of the screen, a little above the center, on every device
// (founder, 2026-12-27: "It needs to be custom ... I don't want users to be looking down for anything").
// Staying is the bright button and has the keyboard's focus, so Enter and Escape both keep the student in.
import { motion } from "framer-motion";
import { useEffect, useRef, type KeyboardEvent } from "react";
import styles from "./leave.module.css";
import { SPRING, useShellMotion } from "./motion";

export function LeaveDialog({
  title,
  text = "Your answers are saved. The clock keeps running until you come back.",
  onStay,
  onLeave,
  leaving = false,
}: {
  title: string;
  text?: string;
  onStay(): void;
  onLeave(): void;
  /** Leave was pressed and the host is still saving: the button is busy. */
  leaving?: boolean;
}) {
  const { reduced } = useShellMotion();
  const stay = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    stay.current?.focus();
    return () => before?.focus?.();
  }, []);
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onStay();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onStay]);
  /** Tab goes round the two buttons, never to the page behind. */
  const keepIn = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab") return;
    const all = [...e.currentTarget.querySelectorAll("button")];
    const next = all.indexOf(document.activeElement as HTMLButtonElement) + (e.shiftKey ? -1 : 1);
    e.preventDefault();
    all[(next + all.length) % all.length]?.focus();
  };
  return (
    <motion.div
      className={styles.scrim}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
      onPointerDown={(e) => e.target === e.currentTarget && onStay()}
    >
      <motion.div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        aria-describedby="leave-text"
        className={styles.box}
        onKeyDown={keepIn}
        initial={reduced ? false : { y: 10, scale: 0.96 }}
        animate={{ y: 0, scale: 1 }}
        transition={SPRING}
      >
        <h2 className={styles.title}>{title}</h2>
        <p id="leave-text" className={styles.text}>
          {text}
        </p>
        <div className={styles.go}>
          <button ref={stay} type="button" className={styles.stay} onClick={onStay}>
            Keep going
          </button>
          <button
            type="button"
            className={styles.leave}
            disabled={leaving}
            aria-busy={leaving || undefined}
            onClick={onLeave}
          >
            Leave
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
