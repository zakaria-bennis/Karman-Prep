"use client";

// Booking a session, or moving one (founder, 2026-11-16 and 2026-11-17: "the calendar to look very
// modern and have very clean animations ... not too much unnecessary text").
//   Calendar  a month at a time, as whole weeks from Sunday to Saturday, with arrows to the months that
//             can be booked and at least the one after. It opens on the month that holds the most of the
//             four weeks that can be booked, and leaves out weeks already gone. A day the tutor has time
//             is a square lighter than the glass behind it; a day with none is only an outline; a day
//             with a session of the student's own is filled with one tone of that session's sky and
//             says its hour; the SAT's day is ruby and shines. The chosen day is a pill that glides
//             from date to date.
//   Length    60, 90 or 120 minutes (Private 10: 60 only, so the choice is not shown).
//   Times     every time the tutor works that day, in the student's own time, in a list that
//             scrolls on its own: the open ones to press, the taken ones grayed out.
//   Requests  the study plan already says what a session works on. This is for anything more: three skills
//             that most need work, pacing (with the student's pace now) and a full-length exam's review,
//             to tap, and a line of the student's own.
// A parent books for their child on the same screen (parent/_portal/BookSheet.tsx, `child`): what to work
// on is the student's and the tutor's to say, so a parent has the line to the tutor alone, and the page
// says it is booked where a student's screen celebrates.
import gsap from "gsap";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { activity } from "./progressData";
import { ledger } from "./progressStats";
import { usePortalData, useSkills, useToday } from "./portalData";
import { calm } from "./homeworkMotion";
import Cheer from "./ScheduleCheer";
import { press, wave } from "./scheduleMotion";
import {
  HOUR,
  RECOMMENDED,
  RULES,
  recommendFor,
  choices,
  clock,
  clockShort,
  dateLong,
  dateShort,
  hours,
  lengthText,
  lengthsFor,
  skyOf,
  standInSat,
  weekStart,
  type Account,
  type Length,
  type Session,
} from "./scheduleData";
import {
  hasTutor,
  isLive,
  isReal,
  satDayOf,
  sayBlocked,
  schedule,
  tutorFirst,
  useSchedule,
} from "./scheduleStore";
import { LEVELS } from "./skills72";
import page from "./schedule.module.css";
import styles from "./scheduleBook.module.css";
import { addDays } from "@/lib/dates/calendar-days";

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
/** The first of a time's month, `by` months on. */
const monthOf = (t: number, by = 0) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth() + by, 1).getTime();
};
/** A month's calendar: whole weeks, Sunday first, without the weeks before the one `from` is in. Stepped by
 *  calendar days, so each cell is a midnight even across a clock change. */
function monthCells(month: number, from: number): number[] {
  const last = addDays(new Date(weekStart(monthOf(month, 1) - 1)), 6).getTime();
  const out: number[] = [];
  for (let d = new Date(Math.max(weekStart(month), weekStart(from))); d.getTime() <= last; )
    (out.push(d.getTime()), (d = addDays(d, 1)));
  return out;
}

const Turn = ({ d }: { d: string }) => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    fill="none"
    stroke="currentColor"
    aria-hidden="true"
  >
    <path d={d} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export default function Book({
  account,
  now,
  moving,
  full,
  onBooked,
  onMoved,
  onBuy,
  onChat,
  child,
  onSending,
}: {
  account: Account;
  now: number;
  /** The session being moved, when this is a move and not a new booking. */
  moving: Session | null;
  /** The tutor has nothing open (shown as its own state). */
  full: boolean;
  onBooked: (booked: { start: number; minutes: Length }) => void;
  onMoved: () => void;
  onBuy: () => void;
  onChat: () => void;
  /** A parent is booking: their child's first name. */
  child?: string;
  /** Told when it is sent, and when it was refused. */
  onSending?: (on: boolean) => void;
}) {
  const lengths = lengthsFor(account.pack);
  // what to work on: a real student's own skill levels and pace; the design page's made-up ones
  const real = usePortalData();
  const skills = useSkills();
  const picks = useMemo(() => {
    if (!real) return RECOMMENDED;
    const pace = ledger(real.student, activity(real.student)).pace.at(-1) ?? 0;
    return recommendFor(skills, pace);
  }, [real, skills]);
  const [busy, setBusy] = useState(false);
  const sat = satDayOf(standInSat(useToday().getTime()));
  const [minutes, setMinutes] = useState<Length>(moving?.minutes ?? lengths[0]);
  // the page's clock ticks every second; the open times only need the minute
  const minute = Math.floor(now / 60_000) * 60_000;
  // the tutor's open times come a moment after the page, and the days are drawn again with them
  const { times: known } = useSchedule();
  const looking = known === "loading";
  const days = useMemo(
    () => choices(account, minute, minutes, moving ?? undefined, full),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `known` says the times choices() reads have changed
    [account, minute, minutes, moving, full, known]
  );
  const mine = useMemo(
    () => account.sessions.filter((s) => s.state === "booked" && s.id !== moving?.id),
    [account, moving]
  );
  // the months: from the first day that can be booked to the last, and always one more to look at
  const months = useMemo(() => {
    if (days.length === 0) return [];
    const first = days[0].day;
    const end = monthOf(days[days.length - 1].day, 1);
    const out: { month: number; cells: number[] }[] = [];
    for (let m = monthOf(first); m <= end; m = monthOf(m, 1))
      out.push({ month: m, cells: monthCells(m, first) });
    return out;
  }, [days]);
  const [turned, setTurned] = useState<number | null>(null);
  const best = useMemo(() => {
    const held = months.map((m) => days.filter((d) => m.cells.includes(d.day)).length);
    return held.indexOf(Math.max(...held));
  }, [months, days]);
  const turnedTo = months.findIndex((m) => m.month === turned);
  const at = turnedTo < 0 ? best : turnedTo;
  const cells = useMemo(() => months[at]?.cells ?? [], [months, at]);
  // the page keeps its height from month to month
  const rows = Math.max(0, ...months.map((m) => m.cells.length / 7));
  const month = months[at]?.month ?? days[0]?.day ?? now;
  const inView = days.filter((d) => cells.includes(d.day));
  const [picked, setPicked] = useState<number | null>(null);
  const day = picked ?? (inView.find((d) => d.times.length > 0) ?? inView[0])?.day ?? null;
  const today = days.find((d) => d.day === day);
  const booked = day === null ? [] : mine.filter((s) => sameDay(s.start, day));
  const [time, setTime] = useState<number | null>(null);
  const start = time !== null && today?.times.includes(time) ? time : null;
  const [focus, setFocus] = useState<string[]>(moving?.focus ?? []);
  const [note, setNote] = useState(moving?.note ?? "");
  const [done, setDone] = useState<{ start: number; minutes: Length } | null>(null);

  const left = hours(account).left + (moving ? moving.minutes / 60 : 0);
  const nothing = days.every((d) => d.times.length === 0);
  const short = nothing && days.every((d) => d.why === "hours");
  // the student came to book and the tutor has no booking calendar: Karman is told
  const blocked = nothing && !short && hasTutor() && isReal() && !isLive();
  useEffect(() => {
    if (blocked) sayBlocked();
  }, [blocked]);

  const turn = (by: number) => {
    setTurned(months[at + by].month);
    setPicked(null);
    setTime(null);
  };

  // the pill that marks the chosen day glides to it
  const grid = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLElement>(null);
  const placed = useRef(false);
  useLayoutEffect(() => {
    const move = () => {
      const cell = grid.current?.querySelector<HTMLElement>("[aria-pressed=true] [data-face]");
      const button = cell?.parentElement;
      if (!pill.current) return;
      if (!cell || !button) {
        // a month with nothing to choose
        gsap.set(pill.current, { opacity: 0 });
        placed.current = false;
        return;
      }
      // where the square is laid out, whatever is moving at the moment (the dates arrive in a wave)
      const to = {
        x: button.offsetLeft + cell.offsetLeft,
        y: button.offsetTop + cell.offsetTop,
        width: cell.offsetWidth,
        height: cell.offsetHeight,
      };
      if (!placed.current || calm()) gsap.set(pill.current, { ...to, opacity: 1 });
      else
        gsap.to(pill.current, {
          ...to,
          opacity: 1,
          duration: 0.2,
          ease: "power3.out",
          overwrite: true,
        });
      placed.current = true;
    };
    move();
    const sized = new ResizeObserver(() => {
      placed.current = false;
      move();
    });
    if (grid.current) sized.observe(grid.current);
    return () => sized.disconnect();
  }, [day, cells]);
  // the dates come in as a wave once, when the calendar opens
  useEffect(() => {
    if (calm() || !grid.current) return;
    gsap.fromTo(
      grid.current.querySelectorAll("button"),
      { opacity: 0, y: 8 },
      {
        opacity: 1,
        y: 0,
        duration: 0.4,
        stagger: { each: 0.012, from: "start" },
        ease: "power3.out",
        clearProps: "transform,opacity",
      }
    );
  }, []);

  const times = useRef<HTMLUListElement>(null);
  useEffect(() => {
    // the list opens at the first time that can be had, not at a morning of taken ones
    const list = times.current;
    const free = list?.querySelector("button:not(:disabled)");
    if (list && free)
      list.scrollTop += free.getBoundingClientRect().top - list.getBoundingClientRect().top - 2;
    return wave(list);
  }, [day, minutes, known]);

  // the celebration waits for the booking to go through; a refusal is said by the store
  const send = async () => {
    if (start === null || busy) return;
    setBusy(true);
    onSending?.(true);
    const ok = moving
      ? await schedule.move(moving.id, start, now)
      : await schedule.book({ start, minutes, focus, note: note.trim() || undefined });
    setBusy(false);
    if (!ok) return onSending?.(false);
    onBooked({ start, minutes });
    if (!child) setDone({ start, minutes });
  };

  return (
    <div className={styles.book}>
      {done && (
        <Cheer
          {...done}
          moved={!!moving}
          onDone={() => {
            setDone(null);
            setTime(null);
            setFocus([]);
            setNote("");
            if (moving) onMoved();
          }}
        />
      )}
      <header className={styles.head}>
        <h2 id="book-title">{moving ? "Move" : "Book"}</h2>
        {moving && (
          <button type="button" className={page.quiet} onClick={onMoved}>
            Keep {dateShort(moving.start)}
          </button>
        )}
      </header>

      {nothing && !(looking && !short) ? (
        short ? (
          <div className={styles.none}>
            <b>No hours left</b>
            <button type="button" className={page.go} onClick={onBuy}>
              Add hours
            </button>
          </div>
        ) : (
          <div className={styles.none}>
            <b>{known === "failed" ? "No times yet" : "Nothing open"}</b>
            <p>
              {!hasTutor()
                ? `Matching ${child ?? "you"} with a tutor`
                : blocked
                  ? `${upper(tutorFirst())}\u2019s calendar isn\u2019t open yet.`
                  : known === "failed"
                    ? `${upper(tutorFirst())}\u2019s calendar didn\u2019t open. Try again in a minute.`
                    : `${upper(tutorFirst())} has no open times in the next 4 weeks.`}
            </p>
            {hasTutor() && (
              <button type="button" className={page.go} onClick={onChat}>
                Message {tutorFirst()}
              </button>
            )}
          </div>
        )
      ) : (
        <>
          <div className={styles.pick}>
            <div className={styles.cal}>
              <div className={styles.month}>
                <button
                  type="button"
                  aria-label="Previous month"
                  disabled={at <= 0}
                  onClick={() => turn(-1)}
                >
                  <Turn d="M10 3.500 5.500 8l4.500 4.500" />
                </button>
                <b aria-live="polite">
                  {new Date(month).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                </b>
                <button
                  type="button"
                  aria-label="Next month"
                  disabled={at >= months.length - 1}
                  onClick={() => turn(1)}
                >
                  <Turn d="M6 3.500 10.500 8 6 12.500" />
                </button>
              </div>
              <div className={styles.week} aria-hidden="true">
                {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                  <span key={i}>{d}</span>
                ))}
              </div>
              <div className={styles.grid} ref={grid} role="group" aria-label="Day">
                <i className={styles.pill} ref={pill} aria-hidden="true" />
                {cells.map((cell) => {
                  const info = days.find((d) => d.day === cell);
                  const date = new Date(cell);
                  const open = info?.times.length ?? 0;
                  const satHere = sat !== null && sameDay(sat, cell);
                  const own = mine.find((s) => sameDay(s.start, cell));
                  const can = !!info && (open > 0 || !!info.why);
                  return (
                    <button
                      key={cell}
                      type="button"
                      className={styles.day}
                      aria-pressed={cell === day}
                      disabled={!can && !own}
                      data-open={open > 0 || undefined}
                      data-sat={satHere || undefined}
                      data-sky={own ? skyOf(own.start) : undefined}
                      aria-label={`${dateLong(cell)}${open > 0 ? `, ${open} open` : ", nothing open"}${own ? `, ${child ? "a" : "your"} session at ${clock(own.start)}` : ""}${satHere ? `, ${child ? `${child}'s` : "your"} SAT` : ""}`}
                      onClick={(e) => {
                        press(e.currentTarget.querySelector("[data-face]"));
                        setPicked(cell);
                        setTime(null);
                      }}
                    >
                      <span data-face>
                        <b>{date.getDate()}</b>
                        {satHere ? <em>SAT</em> : own && <em>{clockShort(own.start)}</em>}
                      </span>
                    </button>
                  );
                })}
                {Array.from({ length: rows - cells.length / 7 }, (_, i) => (
                  <span key={`row-${i}`} className={styles.row} aria-hidden="true" />
                ))}
              </div>
            </div>

            {lengths.length > 1 && !moving && (
              <div className={styles.lengths} role="group" aria-label="Length">
                {lengths.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={m === minutes}
                    disabled={left < m / 60}
                    onClick={(e) => {
                      press(e.currentTarget);
                      setMinutes(m);
                      setTime(null);
                    }}
                  >
                    {m} min
                  </button>
                ))}
              </div>
            )}

            <div className={styles.when}>
              {booked.map((s) => (
                <p key={s.id} className={styles.booked}>
                  <b>Booked</b> {clock(s.start)}, {lengthText(s.minutes)}
                </p>
              ))}
              {looking ? (
                <p className={styles.shut}>Opening {tutorFirst()}&rsquo;s calendar</p>
              ) : day !== null && today && today.slots.length > 0 && !today.why ? (
                <ul
                  className={styles.times}
                  ref={times}
                  tabIndex={0}
                  aria-label={`Times, ${dateLong(day)}`}
                >
                  {today.slots.map(({ t, open }) => (
                    <li key={t}>
                      <button
                        type="button"
                        aria-pressed={t === start}
                        disabled={!open}
                        data-sky={skyOf(t)}
                        aria-label={open ? clock(t) : `${clock(t)}, not available`}
                        onClick={(e) => {
                          press(e.currentTarget);
                          setTime(t);
                        }}
                      >
                        {clock(t)}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.shut}>
                  {today?.why === "week"
                    ? "This week's session is booked. Private 10 has one a week."
                    : today?.why === "hours"
                      ? "Not enough hours left for this length"
                      : day === null
                        ? `Sessions open ${RULES.aheadDays / 7} weeks ahead`
                        : "No open times"}
                </p>
              )}
            </div>
          </div>

          {!moving && (
            <div className={styles.focus}>
              {!child && (
                <>
                  <h3>Requests</h3>
                  <p>Optional. The study plan already guides each session.</p>
                </>
              )}
              <ol className={styles.picks} hidden={!!child}>
                {(child ? [] : picks).map(({ skill, subject, level, value }) => {
                  const on = focus.includes(skill);
                  return (
                    <li key={skill}>
                      <button
                        type="button"
                        aria-pressed={on}
                        data-kind={subject}
                        onClick={(e) => {
                          press(e.currentTarget);
                          setFocus(on ? focus.filter((f) => f !== skill) : [...focus, skill]);
                        }}
                      >
                        <i aria-hidden="true">
                          <svg
                            viewBox="0 0 16 16"
                            width="14"
                            height="14"
                            fill="none"
                            stroke="currentColor"
                          >
                            <path d="M3.500 8.300l3 3 6-6.600" />
                          </svg>
                        </i>
                        <b>{skill}</b>
                        {(value ?? (level !== undefined && LEVELS[level])) && (
                          <small>{value ?? LEVELS[level!]}</small>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ol>
              <input
                className={styles.note}
                value={note}
                maxLength={120}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  child
                    ? `Note for ${tutorFirst()}`
                    : `Anything you want ${tutorFirst()} to go over?`
                }
                aria-label={`A note for ${tutorFirst()}`}
              />
            </div>
          )}

          <footer className={styles.foot} data-set={start !== null || undefined}>
            <p aria-live="polite">
              {start === null ? (
                "Pick a time"
              ) : (
                <>
                  <b>{dateShort(start)}</b> {clock(start)}, {lengthText(minutes)}
                </>
              )}
            </p>
            <button
              type="button"
              className={page.go}
              disabled={start === null || busy}
              onClick={() => void send()}
            >
              {moving ? "Move session" : "Confirm"}
            </button>
            {moving && start !== null && moving.start - now < RULES.noticeHours * HOUR && (
              <small>Uses {child ? "the" : "your"} one late change.</small>
            )}
          </footer>
        </>
      )}
    </div>
  );
}
