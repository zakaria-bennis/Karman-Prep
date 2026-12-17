"use client";

// The first visit: three short steps, one at a time, each with a small drawing of what to do.
import { useEffect, useId, useRef, useState } from "react";
import styles from "./helper.module.css";

const STEPS = [
  {
    title: "Look around",
    text: "Use the arrows at the top to go from page to page. Tap the page name to jump to any page.",
    art: "look",
  },
  {
    title: "Leave a note",
    text: "Tap Leave a note, then tap anything on the page and say what you think. It saves by itself and goes straight to Zakaria.",
    art: "note",
  },
  {
    title: "Change words",
    text: "Tap Change words, then tap any words on the page and type new ones. You see them right away. Changed your mind? Tap Undo.",
    art: "words",
  },
] as const;

export default function Welcome({ name, onDone }: { name: string; onDone: () => void }) {
  const [i, setI] = useState(0);
  const titleId = useId();
  const next = useRef<HTMLButtonElement>(null);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  useEffect(() => {
    next.current?.focus();
  }, [i]);

  return (
    <div className={styles.welcomeWrap}>
      <div
        className={`${styles.welcome} ${styles.glass}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={(e) => {
          if (e.key === "Escape") onDone();
        }}
      >
        <div className={styles.welcomeArt}>
          <Art kind={step.art} />
        </div>
        <span className={styles.step}>
          {i === 0 ? `Welcome, ${name}. ` : ""}Step {i + 1} of {STEPS.length}
        </span>
        <h2 className={styles.welcomeTitle} id={titleId}>
          {step.title}
        </h2>
        <p className={styles.welcomeText}>{step.text}</p>
        <div className={styles.row}>
          <div className={styles.dots} aria-hidden="true">
            {STEPS.map((s, n) => (
              <span key={s.art} data-on={n === i ? "" : undefined} />
            ))}
          </div>
          {!last && (
            <button type="button" className={styles.quiet} onClick={onDone}>
              Skip
            </button>
          )}
          <button
            ref={next}
            type="button"
            className={styles.go}
            onClick={() => (last ? onDone() : setI(i + 1))}
          >
            {last ? "Start" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** A little drawing of the step: a page, and what you do to it. Drawn in the text color. */
function Art({ kind }: { kind: "look" | "note" | "words" }) {
  return (
    <svg viewBox="0 0 320 120" aria-hidden="true" fill="none" stroke="currentColor">
      <rect x="96" y="14" width="128" height="92" rx="10" strokeWidth="1.75" opacity="0.5" />
      <path
        d="M112 34h60M112 48h90M112 60h80"
        strokeWidth="1.75"
        opacity="0.35"
        strokeLinecap="round"
      />
      {kind === "look" && (
        <>
          <path
            d="M70 60 56 74l14 14"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M250 46l14 14-14 14"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {kind === "note" && (
        <>
          <rect x="112" y="72" width="54" height="20" rx="10" strokeWidth="2" />
          <path
            d="M186 58h58a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8h-34l-14 10v-10h-10a8 8 0 0 1-8-8V66a8 8 0 0 1 8-8Z"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M196 72h40M196 82h24" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {kind === "words" && (
        <>
          <path d="M112 48h90" strokeWidth="6" strokeLinecap="round" opacity="0.18" />
          <path d="M112 48h56" strokeWidth="2" strokeLinecap="round" />
          <path d="M170 40v16" strokeWidth="2" strokeLinecap="round" />
          <path
            d="M232 70a6 6 0 0 1 8.5 8.5L214 105l-10 3 3-10 25-28Z"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}
