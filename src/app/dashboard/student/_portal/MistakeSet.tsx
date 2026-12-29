"use client";
// The top of the Mistake Log: the mistake set (founder, 2026-12-28: "a very clear section where students can go
// over what we're going to call a mistake set. This is shuffled mistakes, in the most effective manner"). A fan of
// the cards of the skills it is about, what is in it, and Start. The server chooses the questions
// (src/lib/play/mistake-set.ts), so this only says what they will be.
import { useMemo } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { QUESTIONS, reviewMinutes } from "@/lib/study-plan/minutes";
import { CardPic } from "./cards/CardPic";
import lib from "./library.module.css";
import styles from "./mistakeSet.module.css";
import { useSkills } from "./portalData";
import { SECTIONS } from "./skills72";
import { StartArrow } from "./StartArrow";

const CARDS = 5;

/** What the set holds. `older`: how many of the `left` were missed before yesterday. */
export function setWords(left: number, older: number): string {
  if (left === 1) return "The one mistake you have so far";
  const asked = Math.min(left, QUESTIONS.review);
  return `${asked} mistakes${older >= asked ? " from earlier days" : ""}, shuffled`;
}

export function MistakeSet({
  left,
  older,
  fixed,
  skills,
  locked,
  onStart,
  onDaily,
}: {
  /** How many mistakes are still to fix. */
  left: number;
  older: number;
  fixed: number;
  /** The skills they are on, those with the most mistakes first. */
  skills: readonly string[];
  /** Free's questions are used up: nothing here can start. */
  locked: boolean;
  onStart: (from: Element) => void;
  /** With nothing to fix: the Daily 10, until today's is done. */
  onDaily?: (from: Element) => void;
}) {
  const all = useSkills();
  const levels = useMemo(
    () => new Map(SECTIONS.flatMap((s) => all[s].flatMap((d) => d.skills)).map((s) => [s.name, s])),
    [all]
  );
  const glass = `${lib.glass} ${styles.set}`;
  if (!left)
    return (
      <section className={glass} data-none aria-label="Mistake set">
        <div>
          <h2>Nothing to fix</h2>
          <p>
            {fixed > 1
              ? `All ${fixed.toLocaleString("en-US")} mistakes fixed`
              : fixed
                ? "Your mistake is fixed"
                : "When you miss a question, you will find it here."}
          </p>
          {onDaily && !locked && (
            <button
              type="button"
              className={`${kit.go} ${kit.start}`}
              onClick={(e) => onDaily(e.currentTarget)}
            >
              Start Daily 10
              <StartArrow />
            </button>
          )}
        </div>
      </section>
    );
  const cards = skills.filter((s) => levels.has(s)).slice(0, CARDS);
  const minutes = reviewMinutes(Math.min(left, QUESTIONS.review));
  return (
    <section className={glass} aria-label="Mistake set">
      {cards.length > 0 && (
        <span className={styles.fan} data-n={cards.length} aria-hidden="true">
          {cards.map((name, i) => (
            <span key={name} style={{ "--i": i - (cards.length - 1) / 2 } as React.CSSProperties}>
              <CardPic skill={name} level={levels.get(name)!.level} eager />
            </span>
          ))}
        </span>
      )}
      <div>
        <h2>Mistake set</h2>
        <p>{setWords(left, older)}</p>
        {!locked && (
          <button
            type="button"
            className={`${kit.go} ${kit.start}`}
            aria-label={`Start the mistake set, about ${minutes} minutes`}
            onClick={(e) => onStart(e.currentTarget)}
          >
            Start
            <small>{minutes} min</small>
            <StartArrow />
          </button>
        )}
      </div>
    </section>
  );
}
