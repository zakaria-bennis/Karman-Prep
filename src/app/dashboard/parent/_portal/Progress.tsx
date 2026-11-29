"use client";

// Progress, for a parent: is it working? The student's own score graph (ProgressGraph.tsx, the one
// the founder approved), with the guarantee's target as a dashed line across it, then the exams in
// plain words, the 72 skills by level, and the skills the last exam says to work on next. Counts
// and levels only: never a question or an answer.
import { motion } from "framer-motion";
import { useMemo, useState } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import {
  Graph,
  Spans,
  niceMarks,
  spanFor,
  type SpanKey,
} from "@/app/dashboard/student/_portal/ProgressGraph";
import {
  NAMES,
  dateOf as dayDate,
  pointOf,
  predict,
  short,
  type Series,
} from "@/app/dashboard/student/_portal/progressData";
import { LEVELS } from "@/app/dashboard/student/_portal/skills72";
import { tick } from "@/app/dashboard/student/_portal/sound";
import { scoreOf } from "@/lib/parent/view";
import { Empty, Piece } from "./bits";
import { useChild, useParent } from "./context";
import styles from "./styles";

const SERIES: Series[] = ["total", "rw", "math"];
const SHORT: Record<Series, string> = { total: "Total", rw: "Reading and Writing", math: "Math" };

function Score() {
  const child = useChild();
  const { still } = useParent();
  const student = child.student;
  const all = useMemo(() => predict(student), [student]);
  const [series, setSeries] = useState<Series>("total");
  const [wanted, setWanted] = useState<SpanKey | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const score = scoreOf(student);
  if (!all.length)
    return (
      <Piece title="Predicted score" className={styles.wide}>
        <Empty>
          {score.first !== null
            ? `${child.firstName}'s first full-length exam: ${score.first}. A second one starts the graph.`
            : `The graph starts after ${child.firstName}'s first two full-length exams.`}
        </Empty>
      </Piece>
    );
  const span = spanFor(wanted, student.days);
  const first0 = all[0].day;
  const from = span.days === Infinity ? first0 : Math.max(first0, student.days - span.days);
  const points = all.filter((p) => p.day >= from);
  const exams = student.exams.filter((e) => e.day >= from).map(pointOf);
  const shown = at === null ? points[points.length - 1] : (points[at] ?? points[points.length - 1]);
  const moved = shown[series] - points[0][series];
  const target = series === "total" ? (child.guarantee?.target ?? null) : null;
  const values = [...points, ...exams].map((p) => p[series]);
  if (target) values.push(target);

  return (
    <Piece className={`${styles.wide} ${styles.scorePiece}`} label="Predicted score">
      <div className={styles.scoreTop}>
        <div>
          <p className={styles.scoreBig}>{shown[series]}</p>
          <p className={styles.ticker} data-down={moved < 0 || undefined}>
            {moved >= 0 ? "+" : "−"}
            {Math.abs(moved)}{" "}
            {at === null ? span.said : `since ${short(dayDate(student, points[0].day))}`}
          </p>
        </div>
        <div className={`${lib.filter} ${styles.series}`} role="group" aria-label="Section">
          {SERIES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={series === s}
              onClick={() => {
                setSeries(s);
                tick();
              }}
            >
              {series === s && (
                <motion.span
                  layoutId="kp-parent-series"
                  className={lib.lens}
                  transition={
                    still ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 34 }
                  }
                />
              )}
              <span>{s === "rw" ? "Reading" : SHORT[s]}</span>
            </button>
          ))}
        </div>
      </div>
      <Graph
        student={student}
        from={from}
        points={points.map((p) => ({ day: p.day, value: p[series] }))}
        ticks={niceMarks(
          values,
          series === "total"
            ? { least: 400, most: 1600, finest: 10 }
            : { least: 200, most: 800, finest: 10 }
        )}
        marked={exams.map((e) => ({ day: e.day, value: e[series] }))}
        goal={target ? { value: target, label: `Target ${target}` } : undefined}
        label={NAMES[series]}
        say={(i) => `${points[i][series]} on ${short(dayDate(student, points[i].day))}`}
        at={at}
        setAt={setAt}
      />
      <Spans id="kp-parent-span" history={student.days} span={span} onPick={setWanted} />
    </Piece>
  );
}

function Exams() {
  const child = useChild();
  const exams = [...child.student.exams].sort((a, b) => b.day - a.day);
  return (
    <Piece title="Exams">
      {exams.length ? (
        <ul className={styles.rows}>
          {exams.slice(0, 8).map((e, i) => {
            const before = exams[i + 1];
            const change = before ? e.score - before.score : null;
            return (
              <li key={`${e.day}-${i}`}>
                <span>
                  {short(dayDate(child.student, e.day))}
                  {e.rw !== undefined && e.math !== undefined && (
                    <small>
                      Reading {e.rw}, Math {e.math}
                    </small>
                  )}
                </span>
                <b className={styles.rowValue}>
                  {e.score}
                  {change !== null && change !== 0 && (
                    <small data-up={change > 0 || undefined}>
                      {change > 0 ? `+${change}` : `−${-change}`}
                    </small>
                  )}
                </b>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>Each full-length practice exam appears here with its score.</Empty>
      )}
    </Piece>
  );
}

function Skills() {
  const child = useChild();
  const { still } = useParent();
  return (
    <Piece title="Skills">
      {child.skills.map((s) => {
        const total = s.levels.reduce((a, b) => a + b, 0);
        return (
          <div key={s.section} className={styles.skill}>
            <p className={styles.skillHead}>
              {s.section}
              <span>
                {s.levels[3]} of {total} proficient
              </span>
            </p>
            <div
              className={lib.band}
              role="img"
              aria-label={LEVELS.map((l, i) => `${l}: ${s.levels[i]}`).join(", ")}
            >
              {[3, 2, 1, 0].map((lvl) =>
                s.levels[lvl] ? (
                  <motion.i
                    key={lvl}
                    data-level={lvl}
                    initial={still ? false : { flexGrow: 0 }}
                    animate={{ flexGrow: s.levels[lvl] }}
                    transition={
                      still
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 140, damping: 24, delay: 0.1 }
                    }
                    style={{ flexBasis: 0 }}
                  />
                ) : null
              )}
            </div>
          </div>
        );
      })}
      <ul className={styles.key}>
        {[3, 2, 1, 0].map((lvl) => (
          <li key={lvl}>
            <i data-level={lvl} />
            {LEVELS[lvl]}
          </li>
        ))}
      </ul>
      {child.reinforce.length > 0 && (
        <div className={styles.focus}>
          <p className={styles.skillHead}>Working on</p>
          <ul>
            {child.reinforce.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      )}
    </Piece>
  );
}

function TestDay() {
  const child = useChild();
  const m = child.testDate?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const on = new Date(+m[1], +m[2] - 1, +m[3]);
  const days = Math.round((on.getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
  if (days < 0) return null;
  return (
    <Piece title="SAT" className={styles.sat}>
      <p className={styles.big}>
        {days === 0 ? "Today" : days === 1 ? "Tomorrow" : `${days} days`}
      </p>
      <p className={styles.small}>
        {on.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
      </p>
    </Piece>
  );
}

export function Progress() {
  return (
    <div className={`${lib.library} ${styles.grid}`}>
      <Score />
      <TestDay />
      <Exams />
      <Skills />
    </div>
  );
}
