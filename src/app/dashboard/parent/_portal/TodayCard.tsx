"use client";

// Today, first on a parent's Home: a ring that fills as the day's work is done, with the count in it, and the
// work itself, a tick on what is finished. The list and the counts are the student's own (src/lib/parent/today.ts).
import { motion } from "framer-motion";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { SortIcon } from "@/app/dashboard/student/_portal/SortIcon";
import { Icon } from "@/app/dashboard/student/_portal/practice";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { kit, Meter, Ring } from "@/components/portal-kit/kit";
import { howLong } from "@/lib/study-plan/summary";
import type { DayTask } from "@/lib/parent/today";
import { More, Piece } from "./bits";
import { useChild, useParent } from "./context";
import styles from "./styles";
import { useRemind } from "./useRemind";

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
  const off = day.rest && !day.done && minutes === 0;
  const remind = useRemind(name, day.minutesLeft);
  return (
    <Piece
      title="Today"
      action={child.daily ? <More onClick={() => go("day")}>Details</More> : undefined}
    >
      <div className={styles.todayBody}>
        <div className={styles.glance}>
          {day.of > 0 && (
            <Ring value={day.done / day.of} label={`${day.done} of ${day.of} done today`}>
              <b>
                {day.done}
                <small> of {day.of}</small>
              </b>
              done
            </Ring>
          )}
          {/* only what the ring does not say */}
          {(off || minutes > 0) && (
            <div className={styles.glanceWords}>
              {off && <p className={styles.glanceBig}>Day off</p>}
              {minutes > 0 && <p>{howLong(minutes)} so far</p>}
            </div>
          )}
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
