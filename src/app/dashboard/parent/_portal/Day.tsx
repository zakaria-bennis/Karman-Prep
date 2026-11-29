"use client";

// Day: one day of the student's work, the page the daily email opens (founder, 2026-11-11: the
// work done, the predicted score and a note from the tutor). Counts and skill levels only, never a
// question or an answer. Arrows step a day back or forward, never past today.
import { motion } from "framer-motion";
import { levelName } from "@/components/portal/skill-levels";
import { Bar, Empty, Piece, dateOf } from "./bits";
import { useChild, useParent } from "./context";
import styles from "./styles";

/** "Thursday, November 12" for a day key, and the day `n` after it (kept here so the page does not
 *  carry the report builder's skill catalog). */
const dayLabel = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

function shiftDay(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function Day({ onDay }: { onDay: (day: string) => void }) {
  const child = useChild();
  const { data, ask, still } = useParent();
  const page = data.day;
  if (!page)
    return (
      <Piece label="Day">
        <Empty>One moment.</Empty>
      </Piece>
    );
  const r = page.report;
  const name = child.firstName;
  const hw = r.homework;
  const anyHomework =
    hw.completed.length + hw.dueToday.length + hw.dueTomorrow.length + hw.pastDue.length > 0;
  const step = (n: number) => onDay(shiftDay(r.day, n));

  return (
    <div className={styles.grid}>
      <Piece className={styles.wide} label={dayLabel(r.day)}>
        <div className={styles.dayNav}>
          <button
            type="button"
            className={styles.glassBtn}
            aria-label="The day before"
            onClick={() => step(-1)}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M14.500 6.500L9 12l5.500 5.500" />
            </svg>
          </button>
          <p className={styles.dayName}>{r.isToday ? "Today" : dayLabel(r.day)}</p>
          <button
            type="button"
            className={styles.glassBtn}
            aria-label="The next day"
            disabled={r.day >= page.today}
            onClick={() => step(1)}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
            </svg>
          </button>
        </div>
        {r.answered ? (
          <div className={styles.dayStats}>
            <p className={styles.big}>
              {r.minutes}
              <small> min</small>
            </p>
            <p className={styles.big}>
              {r.answered}
              <small> questions</small>
            </p>
            <div className={styles.dayAcc}>
              <p className={styles.big}>
                {r.accuracy}%<small> right</small>
              </p>
              <Bar share={r.correct / r.answered} label={`${r.correct} of ${r.answered} right`} />
            </div>
          </div>
        ) : (
          <Empty>
            {r.quiet
              ? r.isToday
                ? "Nothing logged yet today."
                : `A quiet day for ${name}.`
              : r.isToday
                ? "No practice questions yet today."
                : `${name} didn't practice questions this day.`}
          </Empty>
        )}
      </Piece>

      {r.skills.length > 0 && (
        <Piece title="Skills">
          <ul className={styles.rows}>
            {r.skills.slice(0, 8).map((s, i) => (
              <motion.li
                key={s.id}
                initial={still ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={still ? { duration: 0 } : { delay: 0.04 * i }}
              >
                <span>
                  {s.label}
                  <small>
                    {s.levelUp
                      ? `Up to ${levelName(s.levelUp.to)}`
                      : s.firstTry
                        ? "First try"
                        : levelName(s.level)}
                  </small>
                </span>
                <b className={styles.rowCount}>
                  {s.correct}/{s.answered}
                </b>
              </motion.li>
            ))}
          </ul>
        </Piece>
      )}

      {anyHomework && (
        <Piece title="Homework" tint={hw.pastDue.length ? "warn" : undefined}>
          <ul className={styles.rows}>
            {hw.completed.map((h) => (
              <li key={`done-${h.title}-${h.dueOn}`}>
                <span>{h.title}</span>
                <b className={styles.rowState}>Finished</b>
              </li>
            ))}
            {hw.dueToday.map((h) => (
              <li key={`today-${h.title}`}>
                <span>{h.title}</span>
                <b className={styles.rowState}>{r.isToday ? "Due today" : "Due this day"}</b>
              </li>
            ))}
            {hw.dueTomorrow.map((h) => (
              <li key={`next-${h.title}`}>
                <span>{h.title}</span>
                <b className={styles.rowState}>{r.isToday ? "Due tomorrow" : "Due the next day"}</b>
              </li>
            ))}
            {hw.pastDue.slice(0, 4).map((h) => (
              <li key={`late-${h.title}-${h.dueOn}`}>
                <span>{h.title}</span>
                <b className={styles.rowState} data-state="no_show">
                  Late, {dateOf(`${h.dueOn}T12:00:00Z`)}
                </b>
              </li>
            ))}
          </ul>
        </Piece>
      )}

      <Piece title="Score">
        {r.score.current !== null ? (
          <>
            <p className={styles.score}>{r.score.current}</p>
            {r.score.measuredThatDay && (
              <p className={styles.small}>
                {r.score.previous !== null
                  ? `New exam this day, from ${r.score.previous}.`
                  : "From a new exam this day."}
              </p>
            )}
          </>
        ) : (
          <Empty>Shows after {name}&rsquo;s first full-length exam.</Empty>
        )}
      </Piece>

      <Piece title={child.tutor ?? "Tutor"}>
        {r.tutorNote ? (
          <blockquote className={styles.quote}>
            <p>{r.tutorNote.body}</p>
            <footer>{r.tutorNote.from ?? "Your tutor"}</footer>
          </blockquote>
        ) : (
          <Empty>No note this day.</Empty>
        )}
        <button type="button" className={styles.go} onClick={() => ask({ kind: "message" })}>
          {child.tutor ? `Write to ${child.tutor}` : "Write to us"}
        </button>
      </Piece>
    </div>
  );
}
