"use client";

// Questions in Chat (founder, 2026-11-16).
//   QuestionPicker   the student's bookmarked and flagged questions as a grid, each card saying its
//                    skill, its side of the test, where it was met, and how it begins, with a row
//                    of sorts over them. Pressing one chooses it; Close, pressing anywhere outside,
//                    or Escape leaves without choosing.
//   QuestionView     a question sent in a chat, opened to the whole screen with its choices, so
//                    the people in the chat can work on it together. Close, anywhere outside, or
//                    Escape closes it.
//   PhotoView        a photo sent in a chat, opened the same way.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import MathText from "@/components/learn/MathText";
import { useBoxFocus } from "./boxFocus";
import { BROUGHT, type Shared } from "./chatStore";
import { fromReal, isWhole, wordsOf, type Asked, type Listed } from "./mistakeLogData";
import { UNREAD_WORDS } from "./DidntLoad";
import { usePastQuestions } from "./pastQuestions";
import { usePortalData, useSittingsSoon } from "./portalData";
import { dateOf, type Student } from "./progressData";
import styles from "./chatQuestions.module.css";

const SORTS = ["All", "Flagged", "Reading and Writing", "Math"] as const;

/** A signed-in student's own bookmarked and flagged questions, newest first, once each. Never a full-length
 *  exam's: a classmate may not have taken that exam yet (founder, 2026-12-24). Nor today's Challenge, wherever
 *  it was answered: everyone has the same one, and a classmate's may still be open. */
export const savedOf = (student: Student): Shared[] =>
  savedAnswers(student).flatMap((q) => (isWhole(q) ? [sharedOf(student, q)] : []));

function savedAnswers(student: Student): Listed[] {
  const seen = new Set<string>();
  const out: Listed[] = [];
  const sessions = fromReal(student.sittings ?? []);
  const open = new Set(
    sessions
      .filter((s) => s.mode === "challenge" && s.day === student.days)
      .flatMap((s) => s.asked.map((q) => q.questionId))
  );
  for (const session of sessions) {
    for (const q of session.asked) {
      if (q.exam || (!q.bookmarked && !q.flagged)) continue;
      const id = q.questionId ?? q.id;
      if (seen.has(id) || open.has(id)) continue;
      seen.add(id);
      out.push(q);
    }
  }
  return out;
}

function sharedOf(student: Student, q: Asked): Shared {
  const day = dateOf(student, q.day).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
  return {
    id: q.questionId ?? q.id,
    skill: q.found.skill.name,
    section: q.found.section,
    from: `${q.sessionName}, ${day}`,
    prompt: wordsOf(q.sample),
    choices: q.sample.choices,
    flagged: q.flagged,
  };
}

/** Escape leaves, and the keyboard is in the box until then. */
const useBox = (leave: () => void) => {
  const box = useRef<HTMLDivElement>(null);
  useBoxFocus(box);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && leave();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return box;
};

/** Over the whole screen: drawn at the top of the portal's frame, not inside the chat's own pane
 *  (glass keeps what is "fixed" inside itself). */
const Whole = ({ children }: { children: ReactNode }) => {
  const frame = typeof document === "undefined" ? null : document.querySelector(".kp-shell");
  return frame ? createPortal(children, frame) : null;
};

/** The way out that can be seen: a phone has no Escape, and little of the page shows outside. */
const Close = ({ onLeave, first }: { onLeave: () => void; first?: boolean }) => (
  <button
    type="button"
    className={styles.close}
    aria-label="Close"
    data-start={first}
    onClick={onLeave}
  >
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M7 7l10 10M17 7L7 17" />
    </svg>
  </button>
);

export function Card({ q, full = false }: { q: Shared; full?: boolean }) {
  return (
    <span className={styles.card} data-side={q.section === "Math" ? "math" : "rw"}>
      <small>
        {q.flagged ? "Flagged" : "Bookmarked"}
        <i>{q.section}</i>
      </small>
      <b>{q.skill}</b>
      {/* the stored text carries math and underline marks: drawn as the Mistake Log draws them */}
      <span data-full={full || undefined}>
        <MathText text={q.prompt} />
      </span>
      <em>{q.from}</em>
    </span>
  );
}

export function QuestionPicker({
  onPick,
  onLeave,
}: {
  onPick: (q: Shared) => void;
  onLeave: () => void;
}) {
  const [sort, setSort] = useState<(typeof SORTS)[number]>("All");
  const box = useBox(onLeave);
  // the design page brings made-up questions; a signed-in student only their own
  const real = usePortalData();
  // the student's past sittings follow the first screen (portalData.tsx)
  const soon = useSittingsSoon();
  const saved = useMemo(
    () =>
      real
        ? savedAnswers(
            soon && soon !== "failed" ? { ...real.student, sittings: soon.sittings } : real.student
          )
        : [],
    [real, soon]
  );
  // and their questions' words follow those (pastQuestions.ts)
  const past = usePastQuestions(saved);
  const mine = real
    ? saved.flatMap((q) => {
        const whole = past.whole(q);
        return whole ? [sharedOf(real.student, whole)] : [];
      })
    : BROUGHT;
  const sorted = (flagged: boolean | undefined, section: string) =>
    sort === "All" || (sort === "Flagged" ? !!flagged : section === sort);
  const shown = mine.filter((q) => sorted(q.flagged, q.section));
  // what is still to come, or was not read, of the sort that is chosen
  const rest = saved.filter((q) => sorted(q.flagged, q.found.section) && !past.whole(q));
  const unread = soon === "failed" || rest.some(past.failed);
  const coming = soon === null || rest.length > 0;
  return (
    <Whole>
      <div className={styles.screen} onClick={onLeave}>
        <div
          className={styles.sheet}
          ref={box}
          role="dialog"
          aria-modal="true"
          aria-label="Your questions"
          onClick={(e) => e.stopPropagation()}
        >
          <header>
            <h2>Your questions</h2>
            <div className={styles.sorts} role="group" aria-label="Show">
              {SORTS.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={sort === name}
                  onClick={() => {
                    setSort(name);
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <Close onLeave={onLeave} />
          </header>
          {(shown.length === 0 || unread) && (
            <p className={styles.none}>
              {unread
                ? UNREAD_WORDS
                : coming
                  ? "Loading your questions"
                  : sort === "All"
                    ? "No bookmarked or flagged questions yet"
                    : "None here yet"}
            </p>
          )}
          <ul className={styles.grid}>
            {shown.map((q) => (
              <li key={q.id ?? q.skill}>
                <button
                  type="button"
                  onClick={() => onPick(q)}
                  aria-label={`${q.skill}, ${q.from}`}
                >
                  <Card q={q} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Whole>
  );
}

/** As large as it is, or as wide as the screen leaves: a long one scrolls. */
export function PhotoView({ src, onLeave }: { src: string; onLeave: () => void }) {
  const box = useBox(onLeave);
  return (
    <Whole>
      <div className={styles.screen} onClick={onLeave}>
        <div
          className={styles.whole}
          ref={box}
          role="dialog"
          aria-modal="true"
          aria-label="Photo"
          onClick={(e) => e.stopPropagation()}
        >
          <Close onLeave={onLeave} first />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.photo} src={src} alt="Photo" />
        </div>
      </div>
    </Whole>
  );
}

export function QuestionView({ q, onLeave }: { q: Shared; onLeave: () => void }) {
  const box = useBox(onLeave);
  return (
    <Whole>
      <div className={styles.screen} onClick={onLeave}>
        <div
          className={styles.whole}
          ref={box}
          role="dialog"
          aria-modal="true"
          aria-label={q.skill}
          onClick={(e) => e.stopPropagation()}
        >
          <Close onLeave={onLeave} />
          <p className={styles.where}>
            <b>{q.skill}</b>
            <span>
              {q.section}, {q.from}
            </span>
          </p>
          <p className={styles.prompt}>
            <MathText text={q.prompt} />
          </p>
          <ol className={styles.choices}>
            {q.choices.map((choice, n) => (
              <li key={choice}>
                <b>{"ABCD"[n]}</b>
                <MathText text={choice} />
              </li>
            ))}
          </ol>
          <p className={styles.hint}>The answer isn&rsquo;t shown here.</p>
        </div>
      </div>
    </Whole>
  );
}
