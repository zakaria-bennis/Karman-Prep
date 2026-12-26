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
//     that week's, on the long spans). What was done on a day is the Day page's.
// Only time on questions is recorded: a lesson read or watched leaves no row yet, so the name says
// "Practice", never "Study" (src/app/dashboard/student/_portal/progressData.ts, DayLog.minutes).
import { useState } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import progress from "@/app/dashboard/student/_portal/progress.module.css";
import { Graph, spansFor, type SpanKey } from "@/app/dashboard/student/_portal/ProgressGraph";
import { Spans } from "@/app/dashboard/student/_portal/ProgressSpans";
import { clock } from "@/app/dashboard/student/_portal/progressStats";
import type { ChildView } from "@/lib/parent/view";
import { NO_SPANS, minuteMark, minuteMarks, studyModel, studyRead, way } from "./studyLine";
import styles from "./styles";

export function StudyTime({ child }: { child: ChildView }) {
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
  const { title, minutes, change, ticker } = studyRead(student, m, at);

  return (
    <div className={`${progress.progress} ${styles.study}`} data-single="">
      <section
        className={`${lib.glass} ${progress.score}`}
        aria-label="Practice time"
        data-trend={m.change !== null && m.change < 0 ? "down" : "up"}
      >
        <div className={progress.head}>
          <h2>{title}</h2>
          {/* always the long size, so the number never changes the piece's height */}
          <p className={progress.total} data-long="">
            {minutes ? clock(minutes) : "None"}
          </p>
          <p className={progress.ticker} data-way={way(change)}>
            {ticker}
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
