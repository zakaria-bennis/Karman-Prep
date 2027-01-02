"use client";
// The Library's signs (LibraryHero.tsx): a skill to start now, with why it is offered and how long it takes. The
// name opens the skill's own page; Start begins its set.
import kit from "@/components/portal-kit/kit.module.css";
import type { NextSet } from "@/lib/skills/next-set";
import { setMinutes } from "@/lib/study-plan/minutes";
import styles from "./librarySign.module.css";
import { useSetWord } from "./useSetWord";
import { StartArrow } from "./StartArrow";

export function Chevron() {
  return (
    <svg className={styles.chevron} viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M6.5 3.5 12 9l-5.5 5.5" />
    </svg>
  );
}

export function NextUp({
  next,
  onStart,
  onOpen,
}: {
  next: NextSet;
  onStart: (from: Element) => void;
  onOpen: () => void;
}) {
  const go = useSetWord()(next.name);
  return (
    <div className={styles.next}>
      <button type="button" className={styles.skill} onClick={onOpen}>
        <b>{next.name}</b>
        <small>
          {go.begun
            ? `${go.begun.answered} of ${go.begun.total} done`
            : next.planned
              ? "From your study plan"
              : next.fresh
                ? "Not started"
                : "Needs practice"}
          , <span className={styles.min}>{setMinutes(next.skillId)} min</span>
        </small>
      </button>
      <button
        type="button"
        className={`${kit.go} ${kit.start} ${styles.start}`}
        aria-label={go.label}
        onClick={(e) => onStart(e.currentTarget)}
      >
        {go.word}
        <StartArrow />
      </button>
    </div>
  );
}
