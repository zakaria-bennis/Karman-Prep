"use client";

// Where the score is now, for Home (founder, 2026-12-30): the number, the goal, the last month and the days
// left. How far it has come since the start, the sections, the exams and the spans of time are Progress's
// (ProgressScore.tsx). Drawn by the student's own graph.
import { useState } from "react";
import { Graph } from "@/app/dashboard/student/_portal/ProgressGraph";
import { dateOf, predict, saidOn, short } from "@/app/dashboard/student/_portal/progressData";
import progress from "@/app/dashboard/student/_portal/progress.module.css";
import { signed } from "@/components/portal-kit/format";
import { glass } from "@/components/portal-kit/kit";
import type { ChildView } from "@/lib/parent/view";
import styles from "./styles";

/** The days Home's line goes back. */
const MONTH = 30;

const between = (n: number) => Math.min(1600, Math.max(400, n));

function Left({ days }: { days: number | null }) {
  if (days === null || days < 0) return null;
  return (
    <p className={styles.toSat}>
      {days === 0 ? (
        "The SAT is today"
      ) : (
        <>
          <b>{days}</b> {days === 1 ? "day" : "days"} to the SAT
        </>
      )}
    </p>
  );
}

export function ScoreNow({ child }: { child: ChildView }) {
  const [at, setAt] = useState<number | null>(null);
  const { student } = child;
  const from = student.days - MONTH;
  const all = predict(student);
  const points = all.filter((p) => p.day >= from);
  const taken = student.exams.length;

  if (!points.length)
    return (
      <section className={`${glass} ${styles.scoreNow}`} aria-label="Predicted score">
        <Left days={student.testIn} />
        <div className={styles.noScore}>
          <h2>No score yet</h2>
          <div className={styles.taken} aria-hidden="true">
            {[0, 1].map((i) => (
              <i key={i} data-on={i < taken || undefined} />
            ))}
          </div>
          {/* Free comes with one exam, and a prediction takes two */}
          <p>
            {child.planId !== "free"
              ? `${taken} of 2 exams taken`
              : taken
                ? "1 exam taken. A predicted score takes two."
                : "No exam taken yet"}
          </p>
        </div>
      </section>
    );

  // the numbers said are scores that were given; between two exams the line has none (progressData.ts)
  const said = saidOn(student, points);
  const now = said[said.length - 1].total;
  const moved = now - said[0].total;
  const since = all[0].day > from ? `since ${short(dateOf(student, all[0].day))}` : "past month";
  const goal = child.guarantee?.target ?? null;
  // a line that crosses 1000: the number keeps the room of its longest, so nothing beside it moves under a finger
  const digits = said.map((p) => String(p.total).length);
  const room = Math.max(...digits);
  const steady = Math.min(...digits) < room;
  const values = [...points.map((p) => p.total), ...(goal ? [goal] : [])];
  const low = between(Math.floor((Math.min(...values) - 15) / 50) * 50);
  const high = between(Math.ceil((Math.max(...values) + 10) / 50) * 50);
  return (
    <section
      className={`${glass} ${progress.score} ${styles.scoreNow}`}
      aria-label="Predicted score"
      data-trend={moved < 0 ? "down" : "up"}
    >
      <div className={styles.paneHead}>
        <h2>Predicted score</h2>
        <Left days={student.testIn} />
      </div>
      <p className={styles.big} data-size="score">
        {steady ? (
          <span style={{ minWidth: `calc(${room}ch - ${room * 0.02}em)`, textAlign: "right" }}>
            {at === null ? now : said[at].total}
          </span>
        ) : at === null ? (
          now
        ) : (
          said[at].total
        )}
        <small
          className={progress.ticker}
          data-way={moved > 0 ? "up" : moved < 0 ? "down" : "flat"}
        >
          {at !== null
            ? short(dateOf(student, points[at].day))
            : `${moved ? signed(moved) : "No change"} ${since}`}
        </small>
      </p>
      <Graph
        student={student}
        from={points[0].day}
        points={points.map((p) => ({ day: p.day, value: p.total }))}
        ticks={[low, high]}
        goal={goal ? { value: goal, label: `Goal ${goal}` } : undefined}
        label="Predicted score"
        say={(i) => `${said[i].total}.`}
        at={at}
        setAt={setAt}
      />
    </section>
  );
}
