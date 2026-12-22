"use client";

// Settings, Guarantee: the rings a covered Pro student sees (founder's pick, 2026-12-19). The start
// and target score with a line between them, then one round gauge per requirement.
import type { Item, Standing } from "@/lib/pro-guarantee/rules";
import { sayDay } from "@/lib/pro-guarantee/words";
import { Group } from "./settingsControls";
import styles from "./guarantee.module.css";

const NAME: Record<Item["key"], string> = {
  pro: "Days on Pro",
  daily: "Daily 10 days",
  exams: "Full-length exams",
};
const short = (d: string | null) => (d ? sayDay(d).replace(/, \d{4}$/, "") : "");
const pct = (i: Item) => Math.min(100, Math.round((i.count / i.of) * 100));

/** The score promise as a track: where they started, where the target is, and a light that
 *  travels toward the target. */
function Goal({ s }: { s: Standing }) {
  return (
    <div className={styles.goal}>
      <small>Start</small>
      <small>Target</small>
      <b>{s.start}</b>
      <i aria-hidden="true" />
      <b>{s.target}</b>
    </div>
  );
}

/* Three round gauges side by side under the score track, then the test that closes it. */
export function GuaranteeRings({ s, note }: { s: Standing; note?: string }) {
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <Group>
      <Goal s={s} />
      <ul className={styles.rings}>
        {s.items.map((i) => (
          <li key={i.key} data-done={i.done || undefined}>
            <span
              className={styles.ring}
              role="progressbar"
              aria-label={NAME[i.key]}
              aria-valuemin={0}
              aria-valuemax={i.of}
              aria-valuenow={i.count}
            >
              <svg viewBox="0 0 80 80" aria-hidden="true">
                <circle cx="40" cy="40" r={R} />
                <circle
                  cx="40"
                  cy="40"
                  r={R}
                  strokeDasharray={C}
                  strokeDashoffset={C * (1 - pct(i) / 100)}
                  transform="rotate(-90 40 40)"
                />
              </svg>
              <b>{i.count}</b>
              <small>of {i.of}</small>
            </span>
            <span className={styles.ringName}>{NAME[i.key]}</span>
          </li>
        ))}
      </ul>
      {note ? (
        <p className={styles.foot}>{note}</p>
      ) : (
        <p className={styles.then}>
          <span>Then the official SAT</span>
          <output>{s.satBy ? `by ${short(s.satBy)}` : "while on Pro"}</output>
        </p>
      )}
    </Group>
  );
}
