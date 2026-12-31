"use client";

// One day of the student's work, the daily report (founder, 2026-11-11): the page a parent's evening email opens
// (dashboard/parent/_portal/Day.tsx), and on a Private student's own Schedule. The day's own list first, as Today draws it, then what was practiced, in names and counts, never a
// question or an answer. Arrows step a day back or forward, never past today.
import type { ReactNode } from "react";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { clock } from "@/app/dashboard/student/_portal/progressStats";
import { outOf } from "@/components/portal-kit/format";
import { Empty, Panel, Pill, Stat, Stats } from "@/components/portal-kit/kit";
import { addDayKey } from "@/lib/dates/calendar-days";
import type { DailyReport } from "@/lib/parent/daily-report-build";
import { examOn, mendedLine, withEarly, type DayView } from "@/lib/parent/today";
import { DayTasks } from "./DayTasks";
import styles from "./day.module.css";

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
      className={styles.step}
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
    <div className={styles.nav}>
      <Step way="back" onClick={() => onDay(addDayKey(day, -1))} />
      <h2 className={styles.name}>{day === today ? "Today" : dayLabel(day)}</h2>
      <Step way="on" off={day >= today} onClick={() => onDay(addDayKey(day, 1))} />
    </div>
  );
}

export interface DayReportProps {
  /** The day read from the server: null until it is here. */
  page: { report: DailyReport; today: string; work: DayView } | "failed" | null;
  /** The day just asked for, until the server's answer is here. */
  coming: string | null;
  /** The day it is now, and the student's list for it, already on the page. */
  now: string;
  nowWork: DayView;
  /** The student's record, to find the day's exam in. */
  student: Parameters<typeof examOn>[0] & { today?: string };
  /** The skills that became Platinum that day, by name. */
  raised: readonly string[];
  /** How many skills went up that day, in place of the share right: the student's own report. */
  improved?: number;
  /** The student's first name, or null where the student reads it themselves. */
  name: string | null;
  still: boolean;
  onDay: (day: string) => void;
  onRetry?: () => void;
  /** Put on each piece of glass. */
  piece?: string;
  /** Under today's list, while it is today's. */
  underToday?: ReactNode;
  /** After what was practiced. */
  children?: ReactNode;
}

export function DayReport({
  page,
  coming,
  now,
  nowWork,
  student,
  raised,
  improved,
  name,
  still,
  onDay,
  onRetry,
  piece = "",
  underToday,
  children,
}: DayReportProps) {
  if (coming || !page) {
    const day = coming ?? now;
    return (
      <div className={styles.page}>
        <Panel className={`${piece} ${styles.head} ${styles.wait}`} label={dayLabel(day)}>
          <DayNav day={day} today={now} onDay={onDay} />
        </Panel>
        {/* today's own list is already here: the student's Today shows the same one */}
        {day === now && !nowWork.failed && (
          <>
            <Panel title="Work" className={`${piece} ${styles.work}`}>
              <DayTasks tasks={nowWork.tasks} still={still} />
              {underToday}
            </Panel>
            {/* nothing done yet: nothing will stand beside it, so it has the whole width at once */}
            {nowWork.tasks.every((t) => t.state !== "done") && <div className={styles.side} />}
          </>
        )}
      </div>
    );
  }
  if (page === "failed") return <DidntLoad onRetry={onRetry} />;
  const { report: r, work, today } = page;
  const tasks = withEarly(work.tasks, r.early);
  const exam = student.today ? examOn(student, student.today, r.day) : null;

  return (
    <div className={styles.page}>
      <Panel className={`${piece} ${styles.head}`} label={dayLabel(r.day)}>
        <DayNav day={r.day} today={today} onDay={onDay} />
        {r.answered > 0 ? (
          <Stats n={improved === 0 ? 2 : 3}>
            <Stat value={clock(r.minutes)} label="Practiced" />
            <Stat value={r.answered} label={r.answered === 1 ? "Question" : "Questions"} />
            {improved === undefined ? (
              <Stat value={`${r.accuracy}%`} label="Right" />
            ) : (
              // said only when there is one, as Progress does: a zero beside a day of answers reads as a put-down
              improved > 0 && (
                <Stat
                  value={improved}
                  label={improved === 1 ? "Skill improved" : "Skills improved"}
                />
              )
            )}
          </Stats>
        ) : (
          <Empty>
            {r.isToday ? "Nothing yet today" : `${name ?? "You"} didn't practice this day`}
          </Empty>
        )}
      </Panel>

      <Panel title="Work" className={`${piece} ${styles.work}`}>
        {work.failed ? (
          <DidntLoad inline />
        ) : (
          <DayTasks tasks={tasks} still={still} past={!r.isToday} />
        )}
        {r.isToday && underToday}
      </Panel>

      <div className={styles.side}>
        {r.skills.length > 0 && (
          <Panel title="Practiced" className={piece}>
            <ul className={styles.rows}>
              {r.skills.slice(0, 6).map((s) => (
                <li key={s.label}>
                  <span>{s.label}</span>
                  <span className={styles.rowEnd}>
                    {raised.includes(s.label) && <Pill tone="good">Platinum</Pill>}
                    {/* one question on its own is never shown right or wrong */}
                    <b>
                      {s.answered >= COUNTED
                        ? outOf(s.correct, s.answered)
                        : `${s.answered} ${s.answered === 1 ? "question" : "questions"}`}
                    </b>
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {exam && (
          <Panel title="Exam" className={piece}>
            <Stat hero value={exam.score} />
            {exam.before !== null && (
              <p className={styles.small}>{exam.before} on the one before</p>
            )}
            {exam.mended && <p className={styles.note}>{mendedLine(name ?? "you", exam.mended)}</p>}
          </Panel>
        )}
        {children}
      </div>
    </div>
  );
}
