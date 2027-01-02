"use client";

// A class's days: add them all at once from the first day, the weekdays and the hour; move one; call one off.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { centralDay } from "@/lib/dates/test-day";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";
import { WEEKDAYS, planDays } from "@/lib/admin/portal/class-days";
import { yearOf } from "@/lib/admin/portal/year";
import { Confirm, Sheet, Toast, useAction, type Result } from "../_portal/client";
import { useFormDraft } from "../_portal/draft";
import { useSure } from "../_portal/sure";
import ui from "../_portal/admin.module.css";
import { addClassDays, callOffClassDay, moveClassDay } from "./day-actions";

const dayWords = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    timeZone: "America/Chicago",
    weekday: "long",
    month: "long",
    day: "numeric",
    ...yearOf(iso),
  });

/** "17:00", Central: what a time field holds. */
const hourIn = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", {
    timeZone: "America/Chicago",
    hour: "2-digit",
    minute: "2-digit",
  });

export function AddDays({ cohortId, left }: { cohortId: string; left: number }) {
  const { run, pending, said } = useAction();
  const [open, setOpen] = useState(false);
  const { form, put, reset } = useFormDraft(`class-days:${cohortId}`, {
    first: "",
    weekdays: [] as number[],
    time: "17:00",
    count: Math.max(1, left),
    minutes: MARCH_PROGRAM.classMinutes as number,
  });
  const { first, weekdays, time, count, minutes } = form;
  const [problem, setProblem] = useState<string | null>(null);
  const plan =
    first && weekdays.length ? planDays({ first, weekdays, time, count, minutes }) : null;
  // what the button waits for, in the words of the fields above it (as Make the school says it)
  const missing = [
    !first && "a first day",
    !weekdays.length && "a weekday",
    !time && "a start time",
    !(count >= 1) && "the number of classes",
  ].filter((m): m is string => !!m);
  return (
    <>
      <button
        type="button"
        className={ui.btn}
        data-kind="small"
        onClick={() => {
          setProblem(null);
          setOpen(true);
        }}
      >
        Add class days
      </button>
      <Sheet open={open} close={() => setOpen(false)} title="Add class days">
        <form
          className={ui.stack}
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => addClassDays({ cohortId, first, weekdays, time, count, minutes }),
              (r) => {
                setProblem(r.ok ? null : r.error);
                if (!r.ok) return;
                reset();
                setOpen(false);
              }
            );
          }}
        >
          <label className={ui.field}>
            <span>First day</span>
            <input
              className={ui.input}
              type="date"
              value={first}
              required
              onChange={(e) => put({ first: e.target.value })}
            />
          </label>
          <div className={ui.field} role="group" aria-label="Every week on">
            <span>Every week on</span>
            <span className={ui.actions}>
              {WEEKDAYS.map((name, i) => {
                const on = weekdays.includes(i);
                return (
                  <button
                    key={name}
                    type="button"
                    className={ui.btn}
                    data-kind="small"
                    aria-pressed={on}
                    onClick={() =>
                      put({
                        weekdays: on ? weekdays.filter((d) => d !== i) : [...weekdays, i].sort(),
                      })
                    }
                  >
                    {name}
                  </button>
                );
              })}
            </span>
          </div>
          <label className={ui.field}>
            <span>Starts at, Central time</span>
            <input
              className={ui.input}
              type="time"
              value={time}
              required
              onChange={(e) => put({ time: e.target.value })}
            />
          </label>
          <label className={ui.field}>
            <span>Minutes</span>
            <input
              className={ui.input}
              type="number"
              min={30}
              max={180}
              value={minutes}
              onChange={(e) => put({ minutes: Number(e.target.value) })}
            />
          </label>
          <label className={ui.field}>
            <span>How many classes</span>
            <input
              className={ui.input}
              type="number"
              min={1}
              max={MARCH_PROGRAM.totalClasses}
              value={count}
              onChange={(e) => put({ count: Number(e.target.value) })}
            />
          </label>
          {plan && plan.length > 0 && (
            <p className="kp-quiet">
              {plan.length === 1
                ? `One class, ${dayWords(plan[0].start)}.`
                : `From ${dayWords(plan[0].start)} to ${dayWords(plan[plan.length - 1].start)}.`}
            </p>
          )}
          {/* said here: the toast is behind this window */}
          {problem && <p role="alert">{problem}</p>}
          <button className={ui.btn} data-kind="main" disabled={pending || !plan}>
            {pending ? "Adding" : "Add them"}
          </button>
          {count > MARCH_PROGRAM.totalClasses && (
            <small className={ui.note}>
              At most {MARCH_PROGRAM.totalClasses} classes at a time.
            </small>
          )}
          {missing.length > 0 && (
            <small className={ui.note}>
              Still needs {new Intl.ListFormat("en-US").format(missing)}.
            </small>
          )}
        </form>
      </Sheet>
      {!open && <Toast said={said} />}
    </>
  );
}

type Runner = Pick<ReturnType<typeof useAction>, "run" | "pending">;
const Days = createContext<Runner | null>(null);

/** Around the list of days: it keeps what happened on screen when the day's own row moves or goes, and the keyboard,
 *  whose button went with it. */
export function ClassDays({ children }: { children: ReactNode }) {
  const { run: act, pending, said } = useAction();
  const list = useRef<HTMLDivElement>(null);
  const changed = useRef(false);
  const run: Runner["run"] = (fn, after) =>
    act(fn, (r) => {
      changed.current = r.ok;
      after?.(r);
    });
  // the days were read again after a change
  useEffect(() => {
    if (!changed.current) return;
    changed.current = false;
    if (document.activeElement === document.body) list.current?.focus({ preventScroll: true });
  }, [children]);
  return (
    <Days.Provider value={{ run, pending }}>
      <div
        ref={list}
        role="group"
        aria-label="Class days"
        tabIndex={-1}
        style={{ display: "grid", gap: "inherit", minWidth: 0 }}
      >
        {children}
      </div>
      <Toast said={said} />
    </Days.Provider>
  );
}

/** What the two fields hold, in words. */
const dayOn = (day: string) => (day ? dayWords(`${day}T18:00:00Z`) : "that day");
const hourOn = (time: string) =>
  new Date(`2000-01-01T${time || "00:00"}Z`).toLocaleTimeString("en-US", {
    timeZone: "UTC",
    hour: "numeric",
    minute: "2-digit",
  });

/** One coming class day: move it or call it off. Either way the class is emailed. */
export function ChangeDay({ sessionId, at }: { sessionId: string; at: string }) {
  const { run, pending } = useContext(Days)!;
  const [open, setOpen] = useState(false);
  const { sure, sheet, asking } = useSure();
  const { form, put, reset } = useFormDraft(`class-day:${sessionId}`, {
    day: centralDay(Date.parse(at)),
    time: hourIn(at),
  });
  const { day, time } = form;
  const [problem, setProblem] = useState<string | null>(null);
  const done = (r: Result) => {
    setProblem(r.ok ? null : r.error);
    if (!r.ok) return;
    reset();
    setOpen(false);
  };
  return (
    <>
      <button
        type="button"
        className={ui.btn}
        data-kind="small"
        onClick={() => {
          setProblem(null);
          setOpen(true);
        }}
      >
        Change
      </button>
      <Sheet open={open} close={() => !asking && setOpen(false)} title={dayWords(at)}>
        <form
          className={ui.stack}
          onSubmit={async (e) => {
            e.preventDefault();
            const yes = await sure({
              title: `Move this class to ${dayOn(day)}, ${hourOn(time)}?`,
              say: "The students, their parents and the tutor get an email.",
              yes: "Move it",
            });
            if (yes) run(() => moveClassDay({ sessionId, day, time }), done);
          }}
        >
          <label className={ui.field}>
            <span>Day</span>
            <input
              className={ui.input}
              type="date"
              value={day}
              required
              onChange={(e) => put({ day: e.target.value })}
            />
          </label>
          <label className={ui.field}>
            <span>Starts at, Central time</span>
            <input
              className={ui.input}
              type="time"
              value={time}
              required
              onChange={(e) => put({ time: e.target.value })}
            />
          </label>
          <p className="kp-quiet">
            The students, their parents and the tutor get an email about either one.
          </p>
          {/* said here: the toast is behind this window */}
          {problem && <p role="alert">{problem}</p>}
          <span className={ui.actions}>
            <button className={ui.btn} data-kind="main" disabled={pending}>
              Move it
            </button>
            <Confirm
              kind="danger"
              sure="Call it off?"
              disabled={pending}
              onConfirm={() => run(() => callOffClassDay({ sessionId }), done)}
            >
              Call it off
            </Confirm>
          </span>
        </form>
      </Sheet>
      {sheet}
    </>
  );
}
