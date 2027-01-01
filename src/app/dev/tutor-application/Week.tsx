"use client";

// A small week to tap: afternoons and evenings every day, and the mornings of the weekend.
import { Fragment } from "react";
import type { Field, FieldKey } from "./ask";
import { Problem } from "./Fields";
import { DAY_NAMES, DAYS, PARTS, SLOTS } from "./lists";
import type { Application } from "./useApplication";
import s from "./form.module.css";

export default function Week({
  app,
  f,
}: {
  app: Application;
  f: Extract<Field, { kind: "week" }>;
}) {
  const k = f.k as FieldKey;
  const on = (app.a[k] as readonly string[] | undefined) ?? [];
  return (
    <div className={s.field}>
      <div
        className={s.week}
        id={`ta-${k}`}
        tabIndex={-1}
        role="group"
        aria-labelledby={`ta-${k}-name`}
        aria-describedby={app.problems[k] ? `ta-${k}-msg` : undefined}
      >
        <p id={`ta-${k}-name`}>{f.label}</p>
        <div>
          <i />
          {DAYS.map((d) => (
            <small key={d} aria-hidden="true">
              {d}
            </small>
          ))}
          {PARTS.map(({ part, days }) => (
            <Fragment key={part}>
              <small data-part="" aria-hidden="true">
                {part}
              </small>
              {DAYS.map((d) => {
                const slot = `${d} ${part}`;
                return (days as readonly string[]).includes(d) ? (
                  <button
                    key={d}
                    type="button"
                    aria-label={`${DAY_NAMES[d]} ${part.toLowerCase()}`}
                    aria-pressed={on.includes(slot)}
                    // kept in the order of the week, whatever order they are tapped in
                    onClick={() =>
                      app.set(
                        k,
                        SLOTS.filter((x) => (x === slot ? !on.includes(x) : on.includes(x)))
                      )
                    }
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M5 12.500l4.200 4.200L19 7" />
                    </svg>
                  </button>
                ) : (
                  <i key={d} />
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
      <Problem app={app} k={k} />
    </div>
  );
}
