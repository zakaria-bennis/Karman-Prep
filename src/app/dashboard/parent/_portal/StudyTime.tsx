"use client";

// Practice time, for a parent (founder, 2026-12-17: "like a stock market ... when it hits the ground,
// that means the student didn't study at all"). It is the student's own Progress score, laid out the
// same way (ProgressScore.tsx) and drawn by the same graph (ProgressGraph.tsx): the name, one large
// number, a green or red line under it, the spans of time, and the line with its fading fill.
//   - The number is the minutes over the span; the line under it sets them beside the span before,
//     to the same time of day (studyLine.ts). Green when more, red when less: the graph takes it too.
//   - The foot of the graph is 0, so a day with no practice touches the ground.
//   - Today is not over: its piece of line is dotted, to a hollow point.
//   - Pointing at, dragging along or arrowing through the line turns the number into that day's (or
//     that week's, on the long spans), with its questions, right and wrong, and what it was made of.
//     The lines below the number are always there, so nothing moves.
// Only time on questions is recorded: a lesson read or watched leaves no row yet, so the name says
// "Practice", never "Study" (src/app/dashboard/student/_portal/progressData.ts, DayLog.minutes).
import { useState } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import progress from "@/app/dashboard/student/_portal/progress.module.css";
import {
  Graph,
  Spans,
  spansFor,
  type SpanKey,
} from "@/app/dashboard/student/_portal/ProgressGraph";
import { clock } from "@/app/dashboard/student/_portal/progressStats";
import { dateOf, long, short, type DayLog } from "@/app/dashboard/student/_portal/progressData";
import type { ChildView } from "@/lib/parent/view";
import {
  NO_SPANS,
  dayChange,
  madeOf,
  minuteMark,
  minuteMarks,
  studyModel,
  weekChange,
  weekOn,
} from "./studyLine";
import styles from "./styles";

/** What the change is set beside, after the signed minutes. */
const BESIDE: Record<SpanKey, string> = {
  "1d": "vs this time yesterday",
  "7d": "vs this time last week",
  "2w": "vs the 2 weeks before",
  "1m": "vs the month before",
  "3m": "vs the 3 months before",
  "6m": "vs the 6 months before",
  "1y": "vs the year before",
  all: "",
};

/** "+1h 2m", "−25m", with the true minus sign. */
const signedTime = (m: number) => `${m > 0 ? "+" : m < 0 ? "−" : ""}${clock(Math.abs(m))}`;
const way = (m: number | null) => (m === null || m === 0 ? "flat" : m > 0 ? "up" : "down");

/** Questions and right answers in one line: "34 questions, 27 right, 7 wrong". */
function answered(questions: number, correct: number): string {
  if (!questions) return "No questions";
  const n = (x: number) => x.toLocaleString("en-US");
  return `${n(questions)} ${questions === 1 ? "question" : "questions"}, ${n(correct)} right, ${n(questions - correct)} wrong`;
}

export function StudyTime({ child, onToday }: { child: ChildView; onToday?: () => void }) {
  const student = child.student;
  const [wanted, setWanted] = useState<SpanKey | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const [was, setWas] = useState(child.id);
  if (was !== child.id) {
    setWas(child.id);
    setAt(null);
    setWanted(null);
  }
  const m = studyModel(student, wanted);
  const today = student.days;
  const point = at === null ? null : (m.points[at] ?? null);
  const dayLog: DayLog | null = point && !m.weekly ? m.days[point.day] : null;
  const week = point && m.weekly ? weekOn(m.days, point.day) : null;

  // the name: the span's total, or the day (week) pointed at
  const when = (day: number) => (day === today ? "Today" : long(dateOf(student, day)));
  const title = !point
    ? "Practice time"
    : m.weekly
      ? point.day === today
        ? "This week so far"
        : `Week of ${short(dateOf(student, point.day - 6))}`
      : when(point.day);
  const minutes = point ? point.value : m.total;
  const change = point
    ? m.weekly
      ? weekChange(m.days, point.day)
      : dayChange(m.days, point.day)
    : m.change;
  const beside = point
    ? m.weekly
      ? point.day === today
        ? "vs this time last week"
        : "vs the week before"
      : point.day === today
        ? // the same moment seven days back: "this time last week" says it, and a weekday's name
          // made the line too long for a 360-wide phone
          "vs this time last week"
        : "vs a week earlier"
    : BESIDE[m.span.key];
  // with nothing whole to set it beside, the line says what the number covers, in the ink's color
  const ticker =
    change !== null && beside
      ? change === 0
        ? `Same as ${beside.slice(3)}`
        : `${signedTime(change)} ${beside}`
      : point
        ? "Nothing to set it beside yet"
        : m.span.key === "all" || m.span.days > today + 1
          ? `Since ${short(dateOf(student, 0))}`
          : `${m.span.said[0].toUpperCase()}${m.span.said.slice(1)}`;

  // the two lines under the change: what was answered, and what it was made of
  const span = !point
    ? m.days.slice(Math.max(0, today - (m.span.days === Infinity ? today : m.span.days - 1)))
    : null;
  const first = dayLog
    ? answered(dayLog.questions, dayLog.correct)
    : week
      ? answered(week.questions, week.correct)
      : answered(
          span!.reduce((n, l) => n + l.questions, 0),
          span!.reduce((n, l) => n + l.correct, 0)
        );
  const practiced = (n: number, of: number) =>
    of === 1 ? (n ? "Practiced" : "No practice") : `Practiced ${n} of ${of} days`;
  const second = dayLog
    ? madeOf(dayLog) || (dayLog.minutes ? "Practice questions" : "No practice")
    : week
      ? practiced(week.practiced, week.of)
      : practiced(span!.filter((l) => l.minutes > 0 || l.questions > 0).length, span!.length);

  return (
    <div className={progress.progress} data-single="">
      <section
        className={`${lib.glass} ${progress.score} ${styles.study}`}
        aria-label="Practice time"
        data-trend={m.change !== null && m.change < 0 ? "down" : "up"}
      >
        {onToday && (
          // the day's own page (the one the daily email opens), in a corner
          <button type="button" className={`${styles.more} ${styles.studyDay}`} onClick={onToday}>
            Today
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
            </svg>
          </button>
        )}
        <div className={progress.head}>
          <h2>{title}</h2>
          {/* always the long size, so the number never changes the piece's height */}
          <p className={progress.total} data-long="">
            {minutes ? clock(minutes) : "None"}
          </p>
          <p className={progress.ticker} data-way={way(change)}>
            {ticker}
          </p>
          <p className={styles.studyFacts} aria-live="polite">
            <span>{first}</span>
            <span>{second}</span>
          </p>
        </div>

        {/* a choice of one is no choice: the bar waits for a second span */}
        {spansFor(today + 1, true, NO_SPANS).length > 1 && (
          <Spans
            id={`kp-parent-study-${child.id}`}
            history={today + 1}
            skip={NO_SPANS}
            span={m.span}
            onPick={(next) => {
              setWanted(next);
              setAt(null);
            }}
          />
        )}

        {m.points.length < 2 ? (
          // one day is one point, which draws no line: the graph waits for a second day
          <p className={styles.studyWait}>
            {m.total
              ? `${child.firstName}'s line starts tomorrow`
              : `${child.firstName}'s line starts with the first question`}
          </p>
        ) : (
          <Graph
            student={student}
            from={m.from}
            points={m.points}
            ticks={minuteMarks(m.points.map((p) => p.value))}
            format={minuteMark}
            open
            label={m.weekly ? "Practice time a week" : "Practice time a day"}
            say={(i) => {
              const p = m.points[i];
              return `${p.value ? clock(p.value) : "No practice"}${m.weekly ? " that week" : ""}`;
            }}
            at={at}
            setAt={setAt}
          />
        )}
      </section>
    </div>
  );
}
