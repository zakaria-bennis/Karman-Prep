"use client";

// A week to tap: one long pill for the mornings, one for the afternoons, one for the evenings, and every day in each. Days
// next to each other that are both chosen grow together.
import type { Field, FieldKey } from "@/lib/apply/ask";
import { Problem } from "./Fields";
import { DAY_NAMES, DAYS, PARTS, SLOTS } from "@/lib/apply/lists";
import type { Application } from "./useApplication";
import form from "./form.module.css";
import s from "./pick.module.css";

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
    <div className={form.field}>
      <div
        className={s.week}
        id={`ta-${k}`}
        tabIndex={-1}
        role="group"
        aria-labelledby={`ta-${k}-name`}
        aria-describedby={app.problems[k] ? `ta-${k}-msg` : undefined}
      >
        <p id={`ta-${k}-name`}>{f.label}</p>
        <div aria-hidden="true">
          {DAYS.map((d) => (
            <small key={d}>{d}</small>
          ))}
        </div>
        {PARTS.map((part) => (
          <div key={part} data-part="">
            <small aria-hidden="true">{part}s</small>
            {DAYS.map((d, i) => {
              const slot = `${d} ${part}`;
              const has = (at: number) => on.includes(`${DAYS[at]} ${part}`);
              return (
                <button
                  key={d}
                  type="button"
                  aria-label={`${DAY_NAMES[d]} ${part.toLowerCase()}`}
                  aria-pressed={on.includes(slot)}
                  data-before={(i > 0 && has(i - 1)) || undefined}
                  data-after={(i < 6 && has(i + 1)) || undefined}
                  // kept in the order of the week, whatever order they are tapped in
                  onClick={() =>
                    app.set(
                      k,
                      SLOTS.filter((x) => (x === slot ? !on.includes(x) : on.includes(x)))
                    )
                  }
                />
              );
            })}
          </div>
        ))}
      </div>
      <Problem app={app} k={k} />
    </div>
  );
}
