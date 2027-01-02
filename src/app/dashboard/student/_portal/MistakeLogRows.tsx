"use client";
// The Mistake Log's list (founder, 2026-12-28: "Just having some basic information, like what domain and skill that
// question is, should be by default"). A row names the skill, the domain, and when and where it was missed; never
// the question's words, which looked messy. Pressing a row opens the mistake (MistakeLog.tsx).
// Preview shows the question and its choices beside the row it belongs to: under a mouse or a key's focus, or on a
// tap. It never says which choice is right, covers its own row, or moves the list. One whose question could not be
// read says so there, with a way to try again.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import MathText from "@/components/learn/MathText";
import { MathFractions } from "@/components/learn/math-fractions-context";
import QuestionTable from "@/components/learn/QuestionTable";
import FigureChoices from "@/components/learn/figures/FigureChoices";
import { FigureSlot } from "@/components/learn/quiz-shell/FigureSlot";
import lib from "./library.module.css";
import { MODES, wordsOf, type Asked, type Listed, type Session } from "./mistakeLogData";
import DidntLoad from "./DidntLoad";
import { BackCloses } from "./play/backCloses";
import { useDrawnChoices } from "./MistakeLogFigure";
import log from "./mistakeLog.module.css";
import styles from "./mistakeLogRows.module.css";
import { Chevron, Hand, dayName, took } from "./MistakeLogViews";
import type { Student } from "./progressData";
import { timeOfDay } from "./progressStats";

/** Rows in day order, cut into one group for each day. */
function byDay<T extends { day: number }>(rows: readonly T[]): { day: number; rows: T[] }[] {
  const groups: { day: number; rows: T[] }[] = [];
  rows.forEach((row) => {
    const last = groups[groups.length - 1];
    if (last?.day === row.day) last.rows.push(row);
    else groups.push({ day: row.day, rows: [row] });
  });
  return groups;
}

const activityOf = (q: Listed) => (q.mode === "skill" ? MODES.skill : q.sessionName);

export function MistakeRows({
  student,
  asked,
  at,
  current,
  sent,
  whole,
  failed,
  onRetry,
  onOpen,
}: {
  student: Student;
  asked: readonly Listed[];
  /** When a sitting was begun. */
  at: ReadonlyMap<string, number>;
  /** The question that is open beside the list. */
  current?: string;
  /** Whether it was sent to the tutor. */
  sent: (q: Listed) => boolean;
  /** With its question's words, once they are here (pastQuestions.ts). */
  whole: (q: Listed) => Asked | null;
  /** They could not be read, and a way to read them again. */
  failed: (q: Listed) => boolean;
  onRetry: (q: Listed) => void;
  onOpen: (q: Listed) => void;
}) {
  const [peek, setPeek] = useState<{
    q: Listed;
    row: HTMLElement;
    again?: boolean;
    byFocus?: boolean;
    byTap?: boolean;
  } | null>(null);
  // the way from the button into the panel crosses a sliver of the row: it stays open that long
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stay = () => clearTimeout(leaving.current);
  const leave = () => {
    stay();
    leaving.current = setTimeout(() => setPeek(null), 140);
  };
  useEffect(() => () => clearTimeout(leaving.current), []);
  const show = (q: Listed, button: HTMLElement, by: { byFocus?: true; byTap?: boolean } = {}) => {
    stay();
    setPeek({ q, row: button.closest("li")!, ...by });
  };
  const retry = (at: NonNullable<typeof peek>) => {
    stay();
    // it stays open while they are read again
    setPeek({ ...at, again: true });
    onRetry(at.q);
  };
  const peeked = peek && whole(peek.q);
  const unread = peek && !peeked && (failed(peek.q) || !!peek.again);
  return (
    <>
      {byDay(asked).map((group) => (
        <div key={group.day} className={styles.day}>
          <h3>{dayName(student, group.day)}</h3>
          <ul>
            {group.rows.map((q) => (
              <li
                key={q.id}
                data-q={q.id}
                className={styles.item}
                aria-current={current === q.id || undefined}
              >
                <button type="button" className={styles.open} onClick={() => onOpen(q)}>
                  <span className={styles.name}>
                    <b>
                      {q.found.skill.name}
                      {sent(q) && (
                        <span role="img" aria-label="Sent to your tutor">
                          <Hand />
                        </span>
                      )}
                    </b>
                    <small>{q.found.domain}</small>
                  </span>
                  <span className={styles.when}>
                    <span>{activityOf(q)}</span> <small>{timeOfDay(at.get(q.session) ?? 0)}</small>
                  </span>
                </button>
                <button
                  type="button"
                  className={styles.preview}
                  aria-label={`Preview, ${q.found.skill.name}, question ${q.number}`}
                  aria-expanded={peek?.q.id === q.id}
                  onPointerEnter={(e) => e.pointerType === "mouse" && show(q, e.currentTarget)}
                  onPointerLeave={(e) => e.pointerType === "mouse" && leave()}
                  onFocus={(e) => {
                    if (e.currentTarget.matches(":focus-visible"))
                      show(q, e.currentTarget, { byFocus: true });
                  }}
                  onBlur={leave}
                  onClick={(e) => {
                    // under a mouse it is open already
                    const mouse = (e.nativeEvent as PointerEvent).pointerType === "mouse";
                    if (peek?.q.id === q.id && failed(q)) retry(peek);
                    // the first press after a key brought the focus here (which opened it) leaves it open
                    else if (!mouse && peek?.q.id === q.id && !peek.byFocus) setPeek(null);
                    else show(q, e.currentTarget, { byTap: !mouse });
                  }}
                >
                  Preview
                </button>
                <Chevron />
              </li>
            ))}
          </ul>
        </div>
      ))}
      {peek && (peeked || unread) && (
        <Preview
          key={peek.q.id}
          skill={peek.q.found.skill.name}
          row={peek.row}
          onStay={stay}
          onLeave={leave}
          onClose={() => {
            stay();
            setPeek(null);
          }}
        >
          {/* tapped open, it covers the list: the phone's Back closes it */}
          {peek.byTap && <BackCloses onBack={() => setPeek(null)} />}
          {peeked ? (
            <PreviewBody q={peeked} />
          ) : (
            // a press here must not take the focus from the row's own button, which would close this
            <div onMouseDown={(e) => e.preventDefault()}>
              <DidntLoad inline waiting={!failed(peek.q)} onRetry={() => retry(peek)} />
            </div>
          )}
        </Preview>
      )}
    </>
  );
}

const GAP = 4;
/** The panel beside a row. */
function Preview({
  skill,
  row,
  onStay,
  onLeave,
  onClose,
  children,
}: {
  skill: string;
  row: HTMLElement;
  onStay: () => void;
  onLeave: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => void (close.current = onClose));

  // under its row, or over it where there is more room; never on it
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el) return;
    const place = () => {
      const at = row.getBoundingClientRect();
      const pad = 12;
      const high = window.innerHeight;
      // on a phone it ends over the bar, which lay under it with its corners out
      const bar = document.querySelector('nav[aria-label="Portal"]')?.getBoundingClientRect();
      const floor = bar && bar.width > bar.height && bar.top > high / 2 ? bar.top : high;
      const under = floor - at.bottom - GAP - pad;
      const over = at.top - GAP - pad;
      el.style.maxHeight = "";
      const wants = el.scrollHeight;
      const down = wants <= under || under >= over;
      el.style.maxHeight = `${Math.max(120, down ? under : over)}px`;
      el.style.top = down ? `${at.bottom + GAP}px` : "";
      el.style.bottom = down ? "" : `${high - at.top + GAP}px`;
      const wide = Math.min(500, at.width);
      el.style.width = `${wide}px`;
      el.style.left = `${at.right - wide}px`;
    };
    place();
    // a figure is drawn a moment later, and is taller than its place was
    const grown = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(place);
    if (el.firstElementChild) grown?.observe(el.firstElementChild);
    return () => grown?.disconnect();
  }, [row]);

  useEffect(() => {
    // Escape closes the preview and goes no further
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close.current();
    };
    const away = (e: Event) => {
      // a resize comes from the window, which is in no piece of the page
      const on = e.target instanceof Node ? e.target : null;
      if (on && panel.current?.contains(on)) return;
      // its own button answers for itself
      if (on && e.type === "pointerdown" && row.contains(on)) return;
      close.current();
    };
    document.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", away);
    window.addEventListener("scroll", away, true);
    window.addEventListener("resize", away);
    return () => {
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("scroll", away, true);
      window.removeEventListener("resize", away);
    };
  }, [row]);

  // outside the list, whose glass would cut it off
  return createPortal(
    <div
      ref={panel}
      role="group"
      aria-label={`Preview of ${skill}`}
      className={`figure-glass ${lib.library} ${log.mistakes} ${styles.panel}`}
      data-popover
      onPointerEnter={onStay}
      onPointerLeave={(e) => e.pointerType === "mouse" && onLeave()}
    >
      <div>{children}</div>
    </div>,
    document.querySelector(".kp-shell") ?? document.body
  );
}

/** The question and its choices as they were asked, and nothing about the answer. */
function PreviewBody({ q }: { q: Asked }) {
  const drawn = useDrawnChoices(q.sample.figure);
  const math = q.found.section === "Math";
  return (
    <MathFractions.Provider value={math}>
      {q.sample.figure && <FigureSlot q={q.sample.figure} calculator={false} still />}
      <div className={styles.words}>
        <MathText text={wordsOf(q.sample)} serializedFunctionLines={math} equationLines={math} />
      </div>
      {drawn.grid ? (
        <FigureChoices
          choices={drawn.choices}
          selected={null}
          submitted={false}
          serializedFunctionLines={q.sample.figure?.subject === "math"}
        />
      ) : (
        q.sample.choices.length > 0 && (
          <ol
            className={styles.choices}
            data-short={q.sample.choices.every((c) => c.length < 22) || undefined}
          >
            {q.sample.choices.map((choice, i) => {
              const table = drawn.choices[i]?.choice_table_data;
              return (
                <li key={i}>
                  <i>{"ABCD"[i]}</i>
                  {table ? (
                    <QuestionTable
                      data={table}
                      ariaLabel={`Choice ${"ABCD"[i]} table`}
                      className="my-1 w-auto max-w-full shadow-none"
                    />
                  ) : (
                    <span>
                      <MathText text={choice} serializedFunctionLines={math} />
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        )
      )}
    </MathFractions.Provider>
  );
}

export function SessionRows({
  student,
  sessions,
  current,
  onOpen,
}: {
  student: Student;
  sessions: readonly Session[];
  current?: string;
  onOpen: (s: Session) => void;
}) {
  return byDay(sessions).map((group) => (
    <div key={group.day} className={styles.day}>
      <h3>{dayName(student, group.day)}</h3>
      <ul>
        {group.rows.map((s) => (
          <li key={s.id} className={styles.item} aria-current={current === s.id || undefined}>
            <button type="button" className={styles.open} onClick={() => onOpen(s)}>
              <span className={styles.name}>
                <b>{s.name}</b>
                <small>
                  {timeOfDay(s.at)}
                  {s.mode === "skill"
                    ? `, ${MODES.skill}`
                    : (s.mode === "trial" || s.mode === "endless") &&
                      `, ${s.asked[0].found.section}`}
                </small>
              </span>
              <span className={styles.when}>
                <span>
                  {s.right} of {s.asked.length} correct
                </span>{" "}
                <small>{took(s.seconds)}</small>
              </span>
            </button>
            <Chevron />
          </li>
        ))}
      </ul>
    </div>
  ));
}
