"use client";

// A day's work, one row each, a tick on what is finished. The list is the student's own (src/lib/parent/today.ts).
import { motion } from "framer-motion";
import { SortIcon } from "@/app/dashboard/student/_portal/SortIcon";
import { Icon } from "@/app/dashboard/student/_portal/practice";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import type { DayTask } from "@/lib/parent/today";
import { useParent } from "./context";
import styles from "./styles";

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
