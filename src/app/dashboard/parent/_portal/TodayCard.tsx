"use client";

// Today, first on a parent's Home and laid out as the student's own Today is: their character in a ring that
// fills as the day's work is done, and the work itself, a tick on what is finished. The list, the counts and
// the character are the student's own (src/lib/parent/today.ts, Rewards).
import { motion } from "framer-motion";
import dynamic from "next/dynamic";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { SortIcon } from "@/app/dashboard/student/_portal/SortIcon";
import { Icon } from "@/app/dashboard/student/_portal/practice";
import type { Equipped } from "@/app/dashboard/student/_portal/equipped";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { kit, Meter } from "@/components/portal-kit/kit";
import { howLong } from "@/lib/study-plan/summary";
import type { DayTask, DayView } from "@/lib/parent/today";
import { More, Piece } from "./bits";
import { useChild, useParent } from "./context";
import styles from "./styles";
import { useRemind } from "./useRemind";

// the character's drawings are large: they come after the page, into a space already kept
const Buddy = dynamic(
  () => import("@/app/dashboard/student/_portal/HomeworkBuddy").then((m) => m.Buddy),
  { ssr: false }
);

/** The day in a few words: what the ring shows. `practiced`: some work today, whether or not it finished
 *  anything. */
export function dayWords(d: DayView, practiced = false): string {
  if (d.done >= d.of) return "All done";
  if (d.done || practiced) return `${d.done} of ${d.of} done`;
  return d.rest ? "Day off" : "Not started yet";
}

const R = 74;

/** The student's own ring: how much of the day is done, round their character. */
export function DayRing({ share, look, label }: { share: number; look: Equipped; label: string }) {
  return (
    <div className={styles.dayRing}>
      <svg viewBox="0 0 168 168" aria-hidden="true">
        <circle cx="84" cy="84" r={R} />
        <circle
          cx="84"
          cy="84"
          r={R}
          pathLength={1}
          data-fill
          data-none={share ? undefined : ""}
          style={{ strokeDashoffset: 1 - share }}
          transform="rotate(-90 84 84)"
        />
      </svg>
      <Buddy size={92} cheer={0} look={look} label={label} />
    </div>
  );
}

/** A tick, an open circle or the student's own red mark for late work. */
function State({ state }: { state: DayTask["state"] }) {
  return (
    <svg className={styles.taskState} data-state={state} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9.500" />
      {state === "done" && <path d="M7.600 12.300l3 3 5.800-6.200" pathLength={1} />}
      {state === "late" && <path d="M12 6.800v6.400M12 16.800v.2" />}
    </svg>
  );
}

const STATE = { done: "Done", todo: "Waiting", late: "Late" } as const;

/** The day's work, one row each. `past`: a day gone by, where what is unfinished is not waiting. */
export function DayTasks({ tasks, past = false }: { tasks: DayTask[]; past?: boolean }) {
  const { still } = useParent();
  return (
    <ul className={styles.tasks}>
      {tasks.map((t, i) => (
        <motion.li
          key={t.id}
          data-kind={t.kind}
          data-state={t.state}
          initial={still ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={still ? STILL : { ...SLIDE, delay: 0.04 * i }}
        >
          {t.sort === "daily" || t.sort === "challenge" || t.sort === "exam" ? (
            <Icon name={t.sort} size={24} />
          ) : (
            <SortIcon sort={t.sort} />
          )}
          <b>{t.name}</b>
          <small>{t.much}</small>
          <State state={t.state} />
          <span className={styles.hidden}>
            {t.state === "todo" && past ? "Not done" : STATE[t.state]}
          </span>
        </motion.li>
      ))}
    </ul>
  );
}

export function TodayCard() {
  const child = useChild();
  const { go } = useParent();
  const { day, firstName: name } = child;
  const minutes = child.student.log?.[child.student.days]?.minutes ?? 0;
  const waiting = day.tasks.some((t) => t.state === "todo") && !day.rest;
  const remind = useRemind(name, day.minutesLeft);
  return (
    <Piece
      title="Today"
      action={child.daily ? <More onClick={() => go("day")}>Details</More> : undefined}
    >
      <div className={styles.todayBody}>
        <div className={styles.glance}>
          <DayRing
            share={day.of ? day.done / day.of : 0}
            look={child.look as Equipped}
            label={`${name}'s character`}
          />
          <div className={styles.glanceWords}>
            <p className={styles.glanceBig} aria-live="polite">
              {dayWords(day, minutes > 0)}
            </p>
            {minutes > 0 && <p>{howLong(minutes)} so far</p>}
          </div>
          {waiting && !day.failed && (
            <button type="button" className={`${kit.go} ${styles.remind}`} onClick={remind}>
              Remind {name}
            </button>
          )}
        </div>
        <div className={styles.work}>
          <DayTasks tasks={day.tasks.slice(0, 6)} />
          {day.failed && <DidntLoad inline />}
          {day.week.given > 0 && (
            <div className={styles.week}>
              <p>
                Completed assignments
                <b>
                  {day.week.done} of {day.week.given}
                </b>
              </p>
              <Meter
                value={day.week.done / day.week.given}
                label={`${day.week.done} of ${day.week.given} done this week`}
              />
            </div>
          )}
        </div>
      </div>
    </Piece>
  );
}
