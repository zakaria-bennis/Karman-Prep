"use client";

// A class's days: add them all at once from the first day, the weekdays and the hour.
import { useState } from "react";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";
import { WEEKDAYS, planDays } from "@/lib/admin/portal/class-days";
import { Sheet, Toast, useAction } from "../_portal/client";
import ui from "../_portal/admin.module.css";
import { addClassDays } from "./day-actions";

const dayWords = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    timeZone: "America/Chicago",
    weekday: "long",
    month: "long",
    day: "numeric",
  });

export function AddDays({ cohortId, left }: { cohortId: string; left: number }) {
  const { run, pending, said } = useAction();
  const [open, setOpen] = useState(false);
  const [first, setFirst] = useState("");
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [time, setTime] = useState("17:00");
  const [count, setCount] = useState(Math.max(1, left));
  const [minutes, setMinutes] = useState<number>(MARCH_PROGRAM.classMinutes);
  const plan =
    first && weekdays.length ? planDays({ first, weekdays, time, count, minutes }) : null;
  return (
    <>
      <button
        type="button"
        className={ui.btn}
        data-kind="small"
        onClick={() => {
          setCount(Math.max(1, left));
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
                if (r.ok) setOpen(false);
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
              onChange={(e) => setFirst(e.target.value)}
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
                    data-kind={on ? "main" : "small"}
                    aria-pressed={on}
                    onClick={() =>
                      setWeekdays((w) => (on ? w.filter((d) => d !== i) : [...w, i].sort()))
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
              onChange={(e) => setTime(e.target.value)}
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
              onChange={(e) => setMinutes(Number(e.target.value))}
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
              onChange={(e) => setCount(Number(e.target.value))}
            />
          </label>
          {plan && plan.length > 0 && (
            <p className="kp-quiet">
              {plan.length === 1
                ? `One class, ${dayWords(plan[0].start)}.`
                : `From ${dayWords(plan[0].start)} to ${dayWords(plan[plan.length - 1].start)}.`}
            </p>
          )}
          <button className={ui.btn} data-kind="main" disabled={pending || !plan}>
            {pending ? "Adding" : "Add them"}
          </button>
        </form>
      </Sheet>
      <Toast said={said} />
    </>
  );
}
