"use client";

// Day: one day of the student's work, the page the evening email opens (founder, 2026-11-11: the work
// done, the predicted score and a note from the tutor). The day's own list first, as Today draws it, then
// what was practiced, in names and counts, never a question or an answer. Arrows step a day back or
// forward, never past today.
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { clock } from "@/app/dashboard/student/_portal/progressStats";
import { outOf } from "@/components/portal-kit/format";
import { Pill, Stat, Stats, kit } from "@/components/portal-kit/kit";
import { examOn, mendedLine, withEarly } from "@/lib/parent/today";
import { addDayKey } from "@/lib/dates/calendar-days";
import { Empty, Piece } from "./bits";
import { useChild, useParent } from "./context";
import { DayTasks } from "./DayTasks";
import styles from "./styles";
import { useRemind } from "./useRemind";

/** "Thursday, November 12" for a day key (kept here so the page does not carry the report builder's skill
 *  catalog). */
const dayLabel = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

/** A skill says how many were right once this many were answered. */
const COUNTED = 3;

const ARROW = {
  back: "M14.500 6.500L9 12l5.500 5.500",
  on: "M9.500 6.500l5.500 5.500-5.500 5.500",
};

function Step({ way, off, onClick }: { way: "back" | "on"; off?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={styles.glassBtn}
      aria-label={way === "back" ? "The day before" : "The next day"}
      disabled={off}
      onClick={onClick}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d={ARROW[way]} />
      </svg>
    </button>
  );
}

/** The day's name between its arrows: there at once, while what happened that day is on its way. */
function DayNav({
  day,
  today,
  onDay,
}: {
  day: string;
  today: string;
  onDay: (day: string) => void;
}) {
  return (
    <div className={styles.dayNav}>
      <Step way="back" onClick={() => onDay(addDayKey(day, -1))} />
      <h2 className={styles.dayName}>{day === today ? "Today" : dayLabel(day)}</h2>
      <Step way="on" off={day >= today} onClick={() => onDay(addDayKey(day, 1))} />
    </div>
  );
}

/** A text to the child, while today still has work waiting (the one press the program page tells of). */
function Remind() {
  const { day, firstName } = useChild();
  const remind = useRemind(firstName, day.minutesLeft);
  if (day.failed || day.rest || day.tasks.every((t) => t.state !== "todo")) return null;
  return (
    <button type="button" className={`${kit.go} ${styles.fill}`} onClick={remind}>
      Remind {firstName}
    </button>
  );
}

/** `coming`: the day just asked for, until the server's answer is here. */
export function Day({ coming, onDay }: { coming: string | null; onDay: (day: string) => void }) {
  const child = useChild();
  const { data } = useParent();
  const page = data.day;
  const now = child.student.today ?? "";
  if (coming || !page) {
    const day = coming ?? now;
    return (
      <div className={styles.dayPage}>
        <Piece className={`${styles.dayHead} ${styles.dayWait}`} label={dayLabel(day)}>
          <DayNav day={day} today={now} onDay={onDay} />
        </Piece>
        {/* today's own list is already here: Home shows the same one */}
        {day === now && !child.day.failed && (
          <>
            <Piece title="Work" className={styles.dayWork}>
              <DayTasks tasks={child.day.tasks} />
              <Remind />
            </Piece>
            {/* nothing done yet: nothing will stand beside it, so it has the whole width at once */}
            {child.day.tasks.every((t) => t.state !== "done") && <div className={styles.daySide} />}
          </>
        )}
      </div>
    );
  }
  if (page === "failed") return <DidntLoad />;
  const { report: r, work, today } = page;
  const name = child.firstName;
  const raised = new Set(child.raised.filter((x) => x.day === r.day).map((x) => x.name));
  const tasks = withEarly(work.tasks, r.early);
  const exam = child.student.today ? examOn(child.student, child.student.today, r.day) : null;
  const failed = work.failed;

  return (
    <div className={styles.dayPage}>
      {/* on paper the sheet says whose day it is (print.module.css) */}
      <p className={styles.paperHead}>{child.name}</p>
      <Piece className={styles.dayHead} label={dayLabel(r.day)}>
        <DayNav day={r.day} today={today} onDay={onDay} />
        {r.answered > 0 ? (
          <Stats n={3}>
            <Stat value={clock(r.minutes)} label="Practiced" />
            <Stat value={r.answered} label={r.answered === 1 ? "Question" : "Questions"} />
            <Stat value={`${r.accuracy}%`} label="Right" />
          </Stats>
        ) : (
          <Empty>{r.isToday ? "Nothing yet today" : `${name} didn't practice this day`}</Empty>
        )}
      </Piece>

      <Piece title="Work" className={styles.dayWork}>
        {failed ? <DidntLoad inline /> : <DayTasks tasks={tasks} past={!r.isToday} />}
        {r.isToday && <Remind />}
      </Piece>

      <div className={styles.daySide}>
        {r.skills.length > 0 && (
          <Piece title="Practiced" className={styles.dayPracticed}>
            <ul className={styles.rows}>
              {r.skills.slice(0, 6).map((s) => (
                <li key={s.label}>
                  <span>{s.label}</span>
                  <span className={styles.rowEnd}>
                    {raised.has(s.label) && <Pill tone="good">Platinum</Pill>}
                    {/* one question on its own is never shown right or wrong */}
                    <b className={styles.rowCount}>
                      {s.answered >= COUNTED
                        ? outOf(s.correct, s.answered)
                        : `${s.answered} ${s.answered === 1 ? "question" : "questions"}`}
                    </b>
                  </span>
                </li>
              ))}
            </ul>
          </Piece>
        )}
        {exam && (
          <Piece title="Exam">
            <Stat hero value={exam.score} />
            {exam.before !== null && (
              <p className={styles.small}>{exam.before} on the one before</p>
            )}
            {exam.mended && <p className={styles.dayNote}>{mendedLine(name, exam.mended)}</p>}
          </Piece>
        )}
        {r.tutorNote && (
          <Piece title={r.tutorNote.from ?? child.tutor ?? "Tutor"}>
            <p className={styles.dayNote}>{r.tutorNote.body}</p>
          </Piece>
        )}
      </div>
    </div>
  );
}
