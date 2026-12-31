"use client";

// Settings, Guarantee: the rings a covered student sees (founder's pick, 2026-12-19), Pro's here and the
// Cohort's and Private's from SettingsProgramGuarantee.tsx. The start and target score with a line between
// them, then one round gauge per requirement.
import type { ReactNode } from "react";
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

/** The score goal as a track: where they started, where the target is, and a light that
 *  travels toward the target. */
export function Goal({ start, target }: { start: ReactNode; target: ReactNode }) {
  return (
    <div className={styles.goal}>
      <small>Start</small>
      <small>Target</small>
      <b>{start}</b>
      <i aria-hidden="true" />
      <b>{target}</b>
    </div>
  );
}

export interface Ring {
  key: string;
  name: string;
  /** How far round it is. */
  count: number;
  of: number;
  /** Met: said to a screen reader. The color stays the same. */
  done: boolean;
  /** What stands in it, when it is not the count over "of 12". */
  says?: [string, string];
}

const R = 34;
const C = 2 * Math.PI * R;

/** Round gauges side by side, one a requirement. */
export function Rings({ rings }: { rings: readonly Ring[] }) {
  return (
    <ul className={styles.rings}>
      {rings.map((i) => {
        const [big, small] = i.says ?? [String(i.count), `of ${i.of}`];
        return (
          <li key={i.key}>
            <span
              className={styles.ring}
              role="progressbar"
              aria-label={i.name}
              aria-valuemin={0}
              aria-valuemax={i.of}
              aria-valuenow={Math.min(i.of, i.count)}
              aria-valuetext={`${big} ${small}${i.done ? ", met" : ""}`}
            >
              <svg viewBox="0 0 80 80" aria-hidden="true">
                <circle cx="40" cy="40" r={R} />
                <circle
                  cx="40"
                  cy="40"
                  r={R}
                  strokeDasharray={C}
                  strokeDashoffset={C * (1 - Math.min(1, i.of ? i.count / i.of : 0))}
                  transform="rotate(-90 40 40)"
                />
              </svg>
              <b>{big}</b>
              <small>{small}</small>
            </span>
            <span className={styles.ringName}>{i.name}</span>
          </li>
        );
      })}
    </ul>
  );
}

/* Three round gauges side by side under the score track, then the test that closes it. */
export function GuaranteeRings({ s, note }: { s: Standing; note?: string }) {
  return (
    <Group>
      <Goal start={s.start} target={s.target} />
      <Rings rings={s.items.map((i) => ({ ...i, name: NAME[i.key] }))} />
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
