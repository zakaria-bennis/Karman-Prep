"use client";

// Progress, step 2 (founder, 2026-11-15 and 2026-11-16): the numbers and the calendar.
//   Stats      the span is the predicted score's own: one setting for the whole page. Six numbers in his order: time invested, questions answered, skills Gold,
//              pacing, days practiced, exams taken last. Accuracy is inside Questions answered. Exams taken has
//              no small line. Each is a button that opens the number's own
//              page. Each reads like a stock: what it stands at, a ticker of how far it moved over
//              the span chosen (none for all time), and a small line with a fading
//              fill. A line that rose is green and one that fell is red, for every number. They stand two across and
//              three down (founder, 2026-12-29), under the score where there is room (`beside`).
//   Calendar   one month at a time. Each day is a rounded square shaded by how much was done. Pressing
//              a day shows what was done that day. The streak has its own section under it
//              (ProgressStreak.tsx); on a parent's page it is on the date's line.
//              Pressing the month's name opens the list of months; Today goes back in one press. The
//              streak is the portal's one: a finished task a day.
// A student is never compared with other students here. Time is active time only.
// Anything that changes on a press has its place kept, so nothing below it moves. Today and the day
// pressed are marked inside their own squares, so no square ever lies over its neighbor.
import { daysBetween } from "@/lib/dates/calendar-days";
import { maybeExamName } from "@/lib/exams/placement";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { StreakLine } from "./flame/StreakFlame";
import lib from "./library.module.css";
import { usesKeys } from "./keepFocus";
import { usePortalData } from "./portalData";
import styles from "./progressActivity.module.css";
import { dateOf, proficientOn, streakOf, todayOf, type DayLog, type Student } from "./progressData";
import { spanFor, type SpanKey } from "./ProgressGraph";
import { Spans } from "./ProgressSpans";
import {
  STATS,
  STAT_ORDER,
  clock,
  ledger,
  startIn,
  wayOf,
  type Stat,
  type StatKey,
} from "./progressStats";

/** A number's small stock line over the span shown, with a fill that fades out under it. */
function Spark({
  values,
  way,
  flip = false,
}: {
  values: number[];
  way: "up" | "down" | "flat";
  /** Upside down, the lowest value at the top: for pacing, where getting faster should rise. */
  flip?: boolean;
}) {
  const id = useId();
  const w = 104;
  const h = 36;
  const low = Math.min(...values);
  const high = Math.max(...values);
  // one value alone is drawn level across, so a single day still shows
  const drawn = values.length === 1 ? [values[0], values[0]] : values;
  const line = drawn
    .map((v, i) => {
      const x = (i / Math.max(1, drawn.length - 1)) * w;
      const share = high === low ? 0.5 : (v - low) / (high - low);
      const y = 4 + (flip ? share : 1 - share) * (h - 8);
      return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join("");
  return (
    <svg
      className={styles.spark}
      data-way={way}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--way)" stopOpacity="0.4" />
          <stop offset="1" stopColor="var(--way)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L${w} ${h}L0 ${h}Z`} fill={`url(#${id})`} stroke="none" />
      <path d={line} />
    </svg>
  );
}

/** At most `most` values from a run, evenly spaced, always ending on the last one. */
const thin = (values: number[], most = 30) => {
  if (values.length <= most) return values;
  const step = (values.length - 1) / (most - 1);
  return Array.from({ length: most }, (_, i) => values[Math.round(i * step)]);
};

export function Stats({
  student,
  logs,
  wanted,
  onSpan,
  onStat,
  beside,
}: {
  student: Student;
  logs: DayLog[];
  /** The span chosen on the predicted score: these numbers always show the same one. */
  wanted: SpanKey | null;
  onSpan: (span: SpanKey) => void;
  onStat: (stat: StatKey) => void;
  /** Under the score, on its glass: the score's own spans set them. Before there is a score, their own do. */
  beside: boolean;
}) {
  const book = useMemo(() => ledger(student, logs), [student, logs]);
  const period = spanFor(wanted, student.days);
  const to = student.days;
  const last = student.exams.at(-1);
  const from = period.days === Infinity ? 0 : Math.max(0, to - period.days);
  return (
    <section
      className={beside ? styles.stats : `${lib.glass} ${styles.stats}`}
      data-beside={beside || undefined}
      aria-label="Activity"
    >
      {/* the same choices as on the predicted score; choosing here moves both */}
      {(!beside || student.exams.length < 2) && (
        <Spans id="numbers-span" history={student.days} span={period} onPick={onSpan} />
      )}

      <ul className={styles.cells}>
        {STAT_ORDER.map((key) => {
          const stat: Stat = STATS[key];
          const series = book[key];
          // a rate (accuracy, pacing) is compared from its first answer, never from before it
          const start = startIn(key, logs, to, from);
          const moved = series[to] - series[start];
          const way = wayOf(moved, stat.lessIsBetter);
          return (
            <li key={key}>
              <button
                type="button"
                className={styles.stat}
                onClick={() => {
                  onStat(key);
                }}
              >
                <span className={styles.name}>{stat.name}</span>
                <span className={styles.value}>
                  {stat.show(series[to])}
                  {/* a space between the two, for whoever hears it */}
                  {stat.after && <small> {stat.after}</small>}
                </span>
                {/* the ticker's place is kept for all time, when there is nothing to compare */}
                <span className={styles.tick} data-way={way}>
                  {period.days === Infinity ? "" : moved === 0 ? "no change" : stat.moved(moved)}
                </span>
                {/* a count of exams has no line worth drawing: the last one's day stands there */}
                {key === "exams" ? (
                  last && (
                    <span className={styles.lastExam}>
                      Last one{" "}
                      {dateOf(student, last.day).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  )
                ) : (
                  <Spark
                    values={thin(series.slice(start, to + 1))}
                    way={way === "flat" ? "up" : way}
                    flip={stat.lessIsBetter}
                  />
                )}
                <svg
                  className={styles.chev}
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  aria-hidden="true"
                >
                  <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
                </svg>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const monthName = (d: Date) => d.toLocaleDateString("en-US", { month: "long", year: "numeric" });

export function Calendar({
  student,
  logs,
  whose = "your",
  streak = false,
  foot,
}: {
  student: Student;
  logs: DayLog[];
  /** Whose SAT the ringed day is: a parent's page says "the". */
  whose?: "your" | "the";
  /** Whether the streak stands on the date's line (a parent's page: the student's has its own section). */
  streak?: boolean;
  /** What stands under the day pressed (a parent's way to that day's page). */
  foot?: (day: Date) => ReactNode;
}) {
  // today, from midnight: the student's own day (the server's, for this request), not the module's
  const today = todayOf(student);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [picked, setPicked] = useState(student.days);
  const [listing, setListing] = useState(false);
  const head = useRef<HTMLElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const run = useMemo(() => streakOf(student, logs).current, [student, logs]);
  const keptToday = usePortalData()?.today.kept !== false;

  // the two days the calendar rings (founder, 2026-11-16), in the countdown badge's own colors: the
  // day of the SAT in ruby, and the day 30 days before it in gold. Counted as days of the log, so the
  // SAT's day lies past today.
  const satDay = student.testIn === null ? null : student.days + student.testIn;
  const thisYear = today.getFullYear();
  const thisMonthIndex = today.getMonth();
  const thisMonth = useMemo(
    () => new Date(thisYear, thisMonthIndex, 1),
    [thisYear, thisMonthIndex]
  );

  /** Every month the student has been here, the newest first, and on to the month of their SAT. */
  // counted from the student's own day (student.today), not from the fresh Dates made each render
  const months = useMemo(() => {
    const out: Date[] = [];
    const first = dateOf(student, 0);
    const sat = satDay === null ? todayOf(student) : dateOf(student, satDay);
    const at = new Date(
      Math.max(thisMonth.getTime(), new Date(sat.getFullYear(), sat.getMonth(), 1).getTime())
    );
    const stop = new Date(first.getFullYear(), first.getMonth(), 1);
    while (at >= stop) {
      out.push(new Date(at));
      at.setMonth(at.getMonth() - 1);
    }
    return out;
  }, [satDay, student, thisMonth]);

  useEffect(() => {
    if (!listing) return;
    // it opens on the month shown, not on the newest one with this one cut off at its foot
    const shown = list.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (list.current && shown)
      list.current.scrollTop =
        shown.offsetTop - (list.current.clientHeight - shown.offsetHeight) / 2;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setListing(false);
      // the keyboard goes back to what opened the list
      if (head.current?.contains(document.activeElement)) opener.current?.focus();
    };
    const away = (e: PointerEvent) => {
      if (!head.current?.contains(e.target as Node)) setListing(false);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", away);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", away);
    };
  }, [listing]);

  const lead = month.getDay();
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const canBack = month > months[months.length - 1];
  const canNext = month < months[0];
  /** Shows a month, with a day of its own under it: the day pressed in another month stayed there. */
  const open = (to: Date) => {
    setMonth(to);
    const first = student.days - daysBetween(to, today);
    const last = first + new Date(to.getFullYear(), to.getMonth() + 1, 0).getDate() - 1;
    setPicked(Math.max(0, Math.min(student.days, last)));
  };
  const turn = (by: number) => {
    open(new Date(month.getFullYear(), month.getMonth() + by, 1));
  };
  /** A date in the month shown, counted as a day of the student's log (it may lie outside it). */
  const dayOf = (date: number) =>
    student.days - daysBetween(new Date(month.getFullYear(), month.getMonth(), date), today);
  /** The place in the student's log of a date in the month shown, or -1 if it is outside their time. */
  const logOf = (date: number) => {
    const day = dayOf(date);
    return day >= 0 && day <= student.days ? day : -1;
  };
  const markOf = (day: number) =>
    satDay === null
      ? undefined
      : day === satDay
        ? "sat"
        : day === satDay - 30
          ? "month"
          : undefined;
  const sameMonth = month.getTime() === thisMonth.getTime();
  // how many of the month's days that have come so far had practice on them
  const monthDays = Array.from({ length }, (_, i) => logOf(i + 1)).filter((day) => day >= 0);
  const practiced = monthDays.filter((day) => logs[day].questions > 0).length;
  const log = logs[picked];
  // a signed-in student's days carry how many skills were proficient; the design page makes it up
  const improved =
    logs[0]?.proficient !== undefined
      ? Math.max(0, proficientOn(logs, picked) - proficientOn(logs, picked - 1))
      : Math.min(log.sets, (log.day * 7) % 4);
  const when = dateOf(student, picked);
  // what that day was, beyond its numbers: an exam, or the day 30 days before the SAT
  const was =
    log.exam > 0
      ? maybeExamName(log.examForm)
      : markOf(picked) === "month" && `30 days to ${whose} SAT`;

  return (
    <section
      className={`${lib.glass} ${styles.calendar}`}
      data-own={!streak || undefined}
      aria-label="Calendar"
    >
      <header ref={head}>
        {/* the month's name opens the list of months, for going further back in one press */}
        <button
          ref={opener}
          type="button"
          className={styles.month}
          aria-haspopup="listbox"
          aria-expanded={listing}
          onClick={() => {
            setListing(!listing);
          }}
        >
          <h2>{monthName(month)}</h2>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M6.500 9.500L12 15l5.500-5.500" />
          </svg>
        </button>
        {/* back to today in one press; shown only when there is somewhere to come back from */}
        <button
          type="button"
          className={styles.today}
          data-idle={(sameMonth && picked === student.days) || undefined}
          tabIndex={sameMonth && picked === student.days ? -1 : 0}
          onClick={() => {
            setMonth(thisMonth);
            setPicked(student.days);
            // it goes away under the keyboard, which stays at the month
            if (usesKeys()) opener.current?.focus({ preventScroll: true });
          }}
        >
          Today
        </button>
        <button
          type="button"
          aria-label="Month before"
          disabled={!canBack}
          onClick={() => turn(-1)}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M14.500 6.500L9 12l5.500 5.500" />
          </svg>
        </button>
        <button type="button" aria-label="Month after" disabled={!canNext} onClick={() => turn(1)}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
          </svg>
        </button>
        {listing && (
          <ul ref={list} className={styles.months} role="listbox" aria-label="Month">
            {months.map((m) => (
              <li key={m.getTime()} role="option" aria-selected={m.getTime() === month.getTime()}>
                <button
                  type="button"
                  onClick={() => {
                    open(m);
                    setListing(false);
                    opener.current?.focus();
                  }}
                >
                  {monthName(m)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </header>

      {/* a month still to come has nothing to count; its line is kept, empty */}
      <p className={styles.tally}>
        {monthDays.length > 0 && (
          <>
            <b>{practiced}</b> of {monthDays.length} {monthDays.length === 1 ? "day" : "days"}{" "}
            practiced in {month.toLocaleDateString("en-US", { month: "long" })}
          </>
        )}
      </p>

      <div
        className={styles.grid}
        style={{ "--weeks": Math.ceil((lead + length) / 7) } as CSSProperties}
        role="group"
        aria-label="Days"
      >
        {WEEKDAYS.map((name) => (
          <span key={name} className={styles.weekday} aria-hidden="true">
            {name}
          </span>
        ))}
        {Array.from({ length: length }, (_, i) => i + 1).map((date) => {
          const day = logOf(date);
          const done = day < 0 ? 0 : logs[day].questions;
          const level = done === 0 ? 0 : done <= 18 ? 1 : done <= 36 ? 2 : 3;
          const mark = markOf(dayOf(date));
          const marked =
            mark === "sat" ? `, ${whose} SAT` : mark === "month" ? `, 30 days to ${whose} SAT` : "";
          return (
            <button
              key={date}
              type="button"
              className={styles.day}
              style={date === 1 ? ({ gridColumnStart: lead + 1 } as CSSProperties) : undefined}
              data-level={level}
              data-out={day < 0 || undefined}
              data-today={day === student.days || undefined}
              data-mark={mark}
              title={marked ? marked.slice(2, 3).toUpperCase() + marked.slice(3) : undefined}
              aria-pressed={day === picked && day >= 0}
              aria-label={`${month.toLocaleDateString("en-US", { month: "long" })} ${date}${day >= 0 ? `, ${done} ${done === 1 ? "question" : "questions"}` : ""}${marked}`}
              disabled={day < 0}
              onClick={() => {
                setPicked(day);
                // what was done that day is under the month: on a phone it stood behind the bottom bar
                requestAnimationFrame(() => box.current?.scrollIntoView?.({ block: "nearest" }));
              }}
            >
              {date}
            </button>
          );
        })}
      </div>

      {/* what was done on the day pressed. Its height is fixed, so pressing a day moves nothing. */}
      <div ref={box} className={styles.detail} aria-live="polite">
        <div className={styles.detailHead}>
          <h3>
            {when.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
          </h3>
          {streak ? (
            <p className={styles.streak}>
              <StreakLine days={run} kept={keptToday}>
                <span>
                  <b>{run}</b> day streak
                </span>
              </StreakLine>
            </p>
          ) : (
            <p className={styles.was}>{was}</p>
          )}
        </div>
        {log.questions === 0 ? (
          <p className={styles.none}>
            Nothing logged.
            {/* an empty day inside the streak: why it did not end there */}
            {picked < student.days && picked > student.days - run && " Your streak held."}
          </p>
        ) : (
          <dl>
            <div>
              <dd>{log.questions}</dd>
              <dt>{log.questions === 1 ? "question" : "questions"}</dt>
            </div>
            <div>
              <dd>{clock(log.minutes)}</dd>
              <dt>invested</dt>
            </div>
            {/* how many skills went up a level that day (a stand-in until levels are logged). Said
                only when there is one: "0 skills improved" beside a day of answers reads as a
                put-down. */}
            {improved > 0 && (
              <div>
                <dd>{improved}</dd>
                <dt>{improved === 1 ? "skill improved" : "skills improved"}</dt>
              </div>
            )}
          </dl>
        )}
        {streak && <p className={styles.examDay}>{was}</p>}
      </div>
      {foot?.(when)}
    </section>
  );
}
