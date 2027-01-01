"use client";
// The week on Homework (Homework.tsx): a column for each day, with its class or session and its work. Pressing a day's
// name goes to that day.
import { Item } from "./HomeworkBits";
import { lessonsOf, type HomeworkDay } from "./homeworkData";
import styles from "./homework.module.css";

export function WeekDays({
  days,
  onDay,
}: {
  days: readonly HomeworkDay[];
  onDay: (from: number) => void;
}) {
  return (
    <>
      {days.map((d) => (
        <div key={d.from} className={styles.col} data-today={d.from === 0 || undefined} data-in>
          {/* pressing a day's name goes to that day */}
          <button type="button" className={styles.colHead} onClick={() => onDay(d.from)}>
            <b>
              {d.from === 0 ? "Today" : d.date.toLocaleDateString("en-US", { weekday: "short" })}
            </b>
            <span>{d.date.getDate()}</span>
          </button>
          {/* the class or session is part of the week: without it its day looked free */}
          {lessonsOf(d).map((l) => (
            <p key={l.classAt ?? 0} className={styles.colClass}>
              {l.session ? "Session" : "Class"} <b>{l.class}</b>
            </p>
          ))}
          {d.workshops?.map((time) => (
            <p key={`w${time}`} className={styles.colClass}>
              Workshop <b>{time}</b>
            </p>
          ))}
          {!d.class && !d.workshops && !d.work.some((work) => !work.waits) && (
            <span className="sr-only">Nothing due</span>
          )}
          <ul className={styles.list}>
            {d.work
              .filter((work) => !work.waits)
              .map((work) => (
                <Item key={work.id} work={work} small />
              ))}
          </ul>
        </div>
      ))}
    </>
  );
}
