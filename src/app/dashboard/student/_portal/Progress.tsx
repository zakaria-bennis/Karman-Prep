"use client";

// Progress (Free and Pro students; the same page for Cohort and Private). Built one step at a
// time with the founder (2026-11-15); the plan and his answers are in the handover.
//   1. The predicted score, first and centered (ProgressScore.tsx).
//   2. The six numbers, each opening its own page (ProgressStat.tsx), and the calendar
//      (ProgressActivity.tsx).
//   One span of time serves the whole page: chosen on the score or on the numbers, it sets both.
//   A row of the three weakest skills was built and removed (founder, 2026-11-16: "I don't need that
//   pane").
//   What was step 4, History, is now the Mistake Log, a page of its own in the menu (MistakeLog.tsx).
//   5. The new-student page (ProgressStart.tsx): a student who has answered nothing sees where to
//      start, the Daily 10, instead of three panes of zeros.
// With room, the score and its numbers stand beside one tall graph, with the calendar and the streak
// (ProgressStreak.tsx) at the right, all on one screen (founder, 2026-12-29). On a phone nothing
// scrolls: each piece is its own page, with buttons, and the streak is under the numbers.
import { motion } from "framer-motion";
import { useMemo, useState } from "react";
import lib from "./library.module.css";
import { useKeptPart } from "./useKeptPart";
import styles from "./progressBoard.module.css";
import { Calendar, Stats } from "./ProgressActivity";
import { STUDENTS, activity, type Student, type StudentKey } from "./progressData";
import ProgressStart from "./ProgressStart";
import ProgressStat from "./ProgressStat";
import type { StatKey } from "./progressStats";
import type { Found } from "./progressBreakdowns";
import type { SpanKey } from "./ProgressGraph";
import ProgressScore from "./ProgressScore";
import ProgressStreak from "./ProgressStreak";
import { useStudent } from "./portalData";
import { useWide } from "./folders/useWide";
import { useStill } from "@/lib/painting/useStill";

export { STUDENTS, type StudentKey };

const PAGES = ["Score", "Activity", "Calendar"] as const;

export default function Progress({
  rail: menuRail,
  student: key,
  stat,
  onStat,
  extraTime,
  onSkill,
  free,
}: {
  rail: boolean;
  student: StudentKey;
  /** The number whose own page is open, if any. */
  stat: StatKey | null;
  onStat: (stat: StatKey) => void;
  /** The student's accommodation: 1 for standard time, 1.5 or 2 for extra time. */
  extraTime: number;
  /** Opens a skill in the Library. */
  onSkill: (found: Found) => void;
  /** Whether the student is on the Free plan, which has no predicted score. */
  free: boolean;
}) {
  // a tablet on its side keeps the menu at its foot, and has the computer's page
  const wide = useWide();
  const rail = menuRail || wide;
  const still = useStill();
  const student: Student = useStudent(key);
  const logs = useMemo(() => activity(student), [student]);
  const [page, setPage] = useKeptPart("progress", PAGES);
  // one span of time for the whole page: set on the score or on the numbers, it moves both
  const [span, setSpan] = useState<SpanKey | null>(null);
  const show = (name: (typeof PAGES)[number]) => rail || page === name;
  const answered = useMemo(() => logs.reduce((n, l) => n + l.questions, 0), [logs]);
  // a student who has answered nothing has no progress to show: the page says where to start
  if (answered === 0) return <ProgressStart free={free} />;
  if (stat)
    return (
      <ProgressStat
        key={`${key} ${stat}`}
        rail={rail}
        student={student}
        logs={logs}
        stat={stat}
        extraTime={extraTime}
        onSkill={onSkill}
      />
    );
  const numbers = (
    <Stats
      key={`stats ${key}`}
      student={student}
      logs={logs}
      wanted={span}
      onSpan={setSpan}
      onStat={onStat}
      beside={rail}
    />
  );
  const streak = <ProgressStreak key={`streak ${key}`} student={student} logs={logs} />;
  const calendar = <Calendar key={`calendar ${key}`} student={student} logs={logs} />;
  return (
    <div className={`${lib.library} ${styles.board}`}>
      {!rail && (
        <div className={lib.pager} role="group" aria-label="Page">
          {PAGES.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={page === name}
              onClick={() => {
                setPage(name);
              }}
            >
              {page === name && (
                <motion.span
                  layoutId="progress-pager"
                  className={lib.lens}
                  transition={
                    still ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 34 }
                  }
                />
              )}
              <span>{name}</span>
            </button>
          ))}
        </div>
      )}
      {show("Score") && (
        <ProgressScore
          student={key}
          answered={answered}
          free={free}
          wanted={span}
          onSpan={setSpan}
          numbers={rail ? numbers : null}
        />
      )}
      {rail ? (
        <div className={styles.aside}>
          {calendar}
          {streak}
        </div>
      ) : page === "Activity" ? (
        <div className={styles.numbers}>
          {numbers}
          {streak}
        </div>
      ) : (
        page === "Calendar" && calendar
      )}
    </div>
  );
}
