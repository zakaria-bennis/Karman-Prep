"use client";

// The parent's practice line on the website (founder, 2026-12-17, mockup 1 "Every student at a glance":
// the graph and the day as two pieces of glass on the valley). It is the parent portal's own line,
// not a picture of it: the same sums and words (studyLine.ts, studyRead) and the same graph
// (ProgressGraph.tsx Graph), drawn on a made-up student (sample.ts). Beside it, the day pointed at,
// as the parent's Day page shows it: minutes, questions, right, and the skills they were spent on.
// While nobody has touched it and it is in view, an unseen finger walks the last week, a day at a
// time, and rests on today; under reduced motion, or with the painting held still, it stays on today.
import { useEffect, useRef, useState } from "react";
import { Graph, spansFor, type SpanKey } from "@/app/dashboard/student/_portal/ProgressGraph";
import { clock } from "@/app/dashboard/student/_portal/progressStats";
import { LEVELS } from "@/app/dashboard/student/_portal/skills72";
import {
  NO_SPANS,
  minuteMark,
  minuteMarks,
  studyModel,
  studyRead,
} from "@/app/dashboard/parent/_portal/studyLine";
import { parentStudent, skillsOn } from "./sample";

const STUDENT = parentStudent();
const still = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  !!document.getElementById("ks")?.classList.contains("still-motion");

export default function ParentLine({
  name,
  label,
  sample,
}: {
  name: string;
  label: string;
  /** "A sample student. Every name and number here is made up." */
  sample: string;
}) {
  const [wanted, setWanted] = useState<SpanKey | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const touched = useRef(false);
  const host = useRef<HTMLDivElement>(null);
  const m = studyModel(STUDENT, wanted);
  const r = studyRead(STUDENT, m, at);
  const today = STUDENT.days;

  // the walk: day by day across the last week, then a rest on today, then again
  useEffect(() => {
    if (still() || !host.current) return;
    let seen = false;
    const watch = new IntersectionObserver(([e]) => (seen = e.isIntersecting), { threshold: 0.4 });
    watch.observe(host.current);
    let step = -1;
    const t = setInterval(() => {
      if (touched.current || !seen || document.hidden) return;
      step = (step + 1) % 11;
      setAt(step < 7 ? m.points.length - 7 + step : null);
    }, 1100);
    return () => {
      clearInterval(t);
      watch.disconnect();
    };
    // the walk is over the week shown first; once touched it never starts again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const stop = () => {
    if (touched.current) return;
    touched.current = true;
    setAt(null);
  };

  const dayIndex = r.point && !m.weekly ? r.point.day : today;
  const log = m.days[dayIndex];
  const rows = skillsOn(log);
  const isToday = dayIndex === today;

  return (
    <div className="kpw kpw-parent" ref={host}>
      <section
        className="kpw-glass kpw-score"
        aria-label={label}
        data-trend={m.change !== null && m.change < 0 ? "down" : "up"}
        onPointerDown={stop}
        onPointerEnter={(e) => e.pointerType === "mouse" && stop()}
        onKeyDown={stop}
      >
        <div className="kpw-head">
          <h4>{r.title}</h4>
          <p className="kpw-total num">{r.minutes ? clock(r.minutes) : "None"}</p>
          <p className="kpw-ticker" data-way={r.way}>
            {r.ticker}
          </p>
          <p className="kpw-facts">
            <span>{r.first}</span>
            <span>{r.second}</span>
          </p>
        </div>
        <div className="kpw-spans" role="group" aria-label="Span of time">
          {spansFor(today + 1, true, NO_SPANS).map((s) => (
            <button
              key={s.key}
              type="button"
              aria-label={s.label}
              aria-pressed={m.span.key === s.key}
              onClick={() => {
                touched.current = true;
                setWanted(s.key);
                setAt(null);
              }}
            >
              {s.brief}
            </button>
          ))}
        </div>
        <div className="kpw-graph">
          <Graph
            student={STUDENT}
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
        </div>
      </section>

      <section className="kpw-glass kpw-day" aria-label={isToday ? "Today" : r.title}>
        <h4>{isToday ? "Today" : r.title}</h4>
        <ul className="kpw-stats">
          <li>
            <b className="num">{log.minutes ? clock(log.minutes) : "None"}</b>
            <span>Practiced</span>
          </li>
          <li>
            <b className="num">{log.questions}</b>
            <span>Questions</span>
          </li>
          <li>
            <b className="num">
              {log.questions ? `${Math.round((log.correct / log.questions) * 100)}%` : "None"}
            </b>
            <span>Right</span>
          </li>
        </ul>
        <div
          className="kpw-meter"
          data-none={!log.questions || undefined}
          role="img"
          aria-label={`${log.correct} of ${log.questions} right`}
          style={{ "--v": log.questions ? log.correct / log.questions : 0 } as React.CSSProperties}
        >
          <i />
        </div>
        <p className="kpw-meter-say">
          {/* the words of the parent's Day page (Day.tsx) */}
          {log.questions
            ? `${log.correct} of ${log.questions} right`
            : !log.minutes
              ? isToday
                ? "Nothing logged yet today."
                : `A quiet day for ${name}.`
              : isToday
                ? "No practice questions yet today."
                : `${name} didn't practice questions this day.`}
        </p>
        {/* always three rows, so the piece keeps its height from one day to the next */}
        <ul className="kpw-rows">
          {[0, 1, 2].map((i) => {
            const row = rows[i];
            return (
              <li key={i} aria-hidden={!row || undefined}>
                {row && (
                  <>
                    <span>
                      {row.skill}
                      <small>{LEVELS[row.level]}</small>
                    </span>
                    <b className="num">
                      {row.right} of {row.of}
                    </b>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        <p className="kpw-sample">{sample}</p>
      </section>
    </div>
  );
}
