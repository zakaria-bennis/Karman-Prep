"use client";

// Progress, for a parent, answers one thing: how far has my child come, and in which skills. Where the score is
// now, the goal, the days left and this week are Home's. In the middle how far the predicted score has moved, on
// the student's own graph (ProgressScore.tsx); at its left the skills by level; at its right the student's own
// calendar, whose days open the Day page. Under them the practice line (StudyTime.tsx), then in words: what
// reached Platinum and when, what is being worked on, and the exams. On a phone each is a page, as the student's
// are. Counts, levels and names only: never a question or an answer.
import { TOP } from "@/components/portal-kit/levels";
import { motion } from "framer-motion";
import { useMemo, useState, useSyncExternalStore } from "react";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { Calendar } from "@/app/dashboard/student/_portal/ProgressActivity";
import type { SpanKey } from "@/app/dashboard/student/_portal/ProgressGraph";
import { ScorePane } from "@/app/dashboard/student/_portal/ProgressScore";
import progress from "@/app/dashboard/student/_portal/progress.module.css";
import { activity, dateOf as dayDate, short } from "@/app/dashboard/student/_portal/progressData";
import { signed } from "@/components/portal-kit/format";
import { glass, kit } from "@/components/portal-kit/kit";
import { keyOf } from "@/lib/dates/calendar-days";
import { Empty, Piece, dayWord } from "./bits";
import { useChild, useParent } from "./context";
import { SkillRing, StateMark } from "./figures";
import { guaranteeState } from "./Guarantee";
import { barOf, railOf } from "./nav";
import { StudyTime } from "./StudyTime";
import styles from "./styles";

const PAGES = ["Score", "Skills", "Calendar"] as const;
type PageName = (typeof PAGES)[number];

/** Room for the three pieces at once: a laptop, an iPad on its side (wide.module.css), or paper (print.module.css). */
const ROOM = "(min-width: 960px), print";
const roomNow = () => window.matchMedia?.(ROOM).matches ?? false;
function onRoom(changed: () => void) {
  const query = window.matchMedia?.(ROOM);
  query?.addEventListener("change", changed);
  return () => query?.removeEventListener("change", changed);
}

/** A day key at noon, for words about it ("Yesterday", "Dec 14"). */
const noon = (day: string) => `${day}T12:00:00`;

/** Before a second full exam there is no line to draw: how many are taken, with their scores. */
function Waiting() {
  const { exams } = useChild().student;
  return (
    <div className={progress.waiting}>
      <h2>The predicted score starts after 2 full-length exams</h2>
      <div className={progress.slots} role="img" aria-label={`${exams.length} of 2 taken`}>
        {[0, 1].map((i) => (
          <i key={i} data-on={i < exams.length || undefined}>
            {exams[i]?.score}
          </i>
        ))}
      </div>
      <p>
        <b>{exams.length}</b> of 2 taken
      </p>
    </div>
  );
}

function Skills() {
  const child = useChild();
  return (
    <Piece title="Skills" className={styles.skillsPiece}>
      <SkillRing child={child} />
      <ul className={styles.bySection}>
        {child.skills.map((s) => (
          <li key={s.section}>
            {s.section}
            <span>
              <b>{s.levels[TOP]}</b> of {s.levels.reduce((a, b) => a + b, 0)}
            </span>
          </li>
        ))}
      </ul>
    </Piece>
  );
}

/** What reached Platinum, newest first, with its day. */
function Raised() {
  const child = useChild();
  return (
    <Piece title="Reached Platinum">
      {child.failed.includes("raised") ? (
        <DidntLoad inline />
      ) : child.raised.length ? (
        <ul className={styles.rows}>
          {child.raised.slice(0, 6).map((r) => (
            <li key={r.name}>
              <span>{r.name}</span>
              <small>{dayWord(noon(r.day))}</small>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Each skill {child.firstName} masters shows here</Empty>
      )}
    </Piece>
  );
}

/** The skills being practiced now, each with what it asks in plain words. */
function Working() {
  const child = useChild();
  if (!child.working.length) return null;
  return (
    <Piece title="Working on">
      <ul className={styles.rows}>
        {child.working.map((w) => (
          <li key={w.name}>
            <span>
              {w.name}
              {w.means && <small>{w.means}</small>}
            </span>
          </li>
        ))}
      </ul>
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
          {exams.slice(0, 6).map((e, i) => {
            const before = exams[i + 1];
            const change = before ? e.score - before.score : 0;
            return (
              <li key={`${e.day}-${i}`}>
                <span>
                  {short(dayDate(child.student, e.day))}
                  {e.rw !== undefined && e.math !== undefined && (
                    <small>
                      Reading and Writing {e.rw}, Math&nbsp;{e.math}
                    </small>
                  )}
                </span>
                <b className={styles.rowValue}>
                  {change !== 0 && (
                    <small data-up={change > 0 || undefined}>{signed(change)}</small>
                  )}
                  {e.score}
                </b>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>Each full-length exam shows here with its score</Empty>
      )}
    </Piece>
  );
}

/** The way to the Guarantee on a phone, whose bar has no room for it on a taught plan (nav.ts). */
function GuaranteeLine() {
  const child = useChild();
  const { go, rail } = useParent();
  const state = guaranteeState(child);
  if (rail || !railOf(child).includes("guarantee") || barOf(child).includes("guarantee"))
    return null;
  return (
    <button type="button" className={`${glass} ${styles.promise}`} onClick={() => go("guarantee")}>
      <StateMark tone={state?.tone ?? "calm"} size={22} />
      <span>Guarantee</span>
      <b>{state?.word}</b>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
      </svg>
    </button>
  );
}

export function Progress({
  onDay,
  tab: page,
  onTab: setPage,
}: {
  onDay: (day: string) => void;
  /** Kept by the portal, so the way back from a day is to the calendar it was opened from. */
  tab: PageName;
  onTab: (tab: PageName) => void;
}) {
  const child = useChild();
  const { rail, still } = useParent();
  const all = useSyncExternalStore(onRoom, roomNow, () => false) || rail;
  const { student } = child;
  const [span, setSpan] = useState<SpanKey | null>(null);
  // the calendar counts the skills that went up on a day from the recorded moves, never from a guess
  const logs = useMemo(
    () => activity(student).map((l, i) => ({ ...l, proficient: child.proficient[i] ?? 0 })),
    [student, child.proficient]
  );
  const show = (name: PageName) => all || page === name;
  if (child.failed.includes("progress")) return <DidntLoad />;
  return (
    <div className={styles.progressPage}>
      {!all && (
        <div className={lib.pager} role="group" aria-label="Page">
          {PAGES.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={page === name}
              onClick={() => setPage(name)}
            >
              {page === name && (
                <motion.span
                  layoutId="kp-parent-pager"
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
      <div className={`${lib.library} ${progress.progress} ${styles.pieces}`}>
        {show("Score") && (
          <ScorePane student={student} come wanted={span} onSpan={setSpan} waiting={<Waiting />} />
        )}
        {show("Skills") && <Skills />}
        {show("Calendar") && (
          <Calendar
            student={student}
            logs={logs}
            whose="the"
            streak
            foot={
              child.daily
                ? (day) => (
                    <button
                      type="button"
                      className={`${kit.quiet} ${styles.fill}`}
                      onClick={() => onDay(keyOf(day))}
                    >
                      Open this day
                    </button>
                  )
                : undefined
            }
          />
        )}
      </div>
      {show("Score") && <GuaranteeLine />}
      {/* a student who has not begun has no time to draw */}
      {show("Score") && student.log?.some((l) => l.minutes > 0) && <StudyTime child={child} />}
      <div className={styles.thirds}>
        {show("Skills") && <Working />}
        {show("Skills") && <Raised />}
        {show("Score") && <Exams />}
      </div>
    </div>
  );
}
