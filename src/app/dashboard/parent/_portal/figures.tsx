"use client";

// The parent portal's figures: each says one thing at a glance (founder, 2026-11-30: "you can look at
// for maybe 10 seconds and just understand"). Smooth bars and one ring, in the student portal's
// colors: green for practice and Proficient, the level greens for skills, the warning color only
// where something needs the parent.
import { motion } from "framer-motion";
import { LEVELS } from "@/app/dashboard/student/_portal/skills72";
import type { ChildView } from "@/lib/parent/view";
import { useParent } from "./context";
import styles from "./styles";

const DAY = 86_400_000;
const LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

/** The last seven days, today last: a filled bar for each day with practice. */
export function WeekStrip({ child }: { child: ChildView }) {
  const { still } = useParent();
  const log = child.student.log ?? [];
  const days = Array.from({ length: 7 }, (_, i) => {
    const entry = log.find((d) => d.day === child.student.days - 6 + i);
    const date = new Date(Date.now() - (6 - i) * DAY);
    const minutes = entry?.minutes ?? 0;
    return { minutes, on: minutes > 0 || (entry?.questions ?? 0) > 0, date };
  });
  return (
    <figure className={styles.strip} aria-label="Practice, last 7 days">
      {days.map((d, i) => (
        <div
          key={i}
          className={styles.stripDay}
          data-on={d.on || undefined}
          data-today={i === 6 || undefined}
        >
          <span className={styles.stripTrack}>
            <motion.i
              initial={still ? false : { scaleY: 0 }}
              animate={{ scaleY: d.on ? 1 : 0 }}
              transition={
                still
                  ? { duration: 0 }
                  : { delay: 0.1 + i * 0.05, type: "spring", stiffness: 220, damping: 24 }
              }
            />
          </span>
          <b aria-hidden="true">{LETTERS[d.date.getDay()]}</b>
          <span className={styles.hidden}>
            {d.date.toLocaleDateString("en-US", { weekday: "long" })}:{" "}
            {d.on ? `${d.minutes} min` : "no practice"}
          </span>
        </div>
      ))}
    </figure>
  );
}

/** The road from the starting score to the target, with today's score on it. */
export function ScoreRoad({
  start,
  now,
  target,
}: {
  start: number;
  now: number;
  target: number | null;
}) {
  const { still } = useParent();
  const end = target ?? Math.max(now, start) + 100;
  const share = Math.max(0, Math.min(1, (now - start) / Math.max(1, end - start)));
  return (
    <div className={styles.road}>
      <div
        className={styles.roadTrack}
        role="img"
        aria-label={`From ${start} to ${now}${target ? `, target ${target}` : ""}`}
      >
        <motion.i
          initial={still ? false : { scaleX: 0 }}
          animate={{ scaleX: share }}
          transition={
            still ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 22, delay: 0.15 }
          }
        />
      </div>
      <div className={styles.roadEnds}>
        <span>
          <b>{start}</b>Start
        </span>
        {target && (
          <span>
            <b>{target}</b>Target
          </span>
        )}
      </div>
    </div>
  );
}

/** The 72 skills as one ring cut into the four levels, Proficient first, the count in the middle. */
export function SkillRing({ child }: { child: ChildView }) {
  const { still } = useParent();
  const levels: [number, number, number, number] = [0, 0, 0, 0];
  for (const s of child.skills) s.levels.forEach((n, i) => (levels[i] += n));
  const total = levels.reduce((a, b) => a + b, 0) || 1;
  const R = 52;
  const C = 2 * Math.PI * R;
  let at = 0;
  const arcs = [3, 2, 1, 0].map((lvl) => {
    const len = (levels[lvl] / total) * C;
    const arc = { lvl, len, from: at };
    at += len;
    return arc;
  });
  return (
    <div className={styles.ring}>
      <svg
        viewBox="0 0 128 128"
        role="img"
        aria-label={LEVELS.map((l, i) => `${l}: ${levels[i]}`).join(", ")}
      >
        <circle cx="64" cy="64" r={R} className={styles.ringTrack} />
        {arcs.map((a) =>
          a.len > 0 ? (
            <motion.circle
              key={a.lvl}
              cx="64"
              cy="64"
              r={R}
              data-level={a.lvl}
              className={styles.ringArc}
              strokeDasharray={`${a.len} ${C}`}
              initial={still ? false : { strokeDashoffset: -a.from + a.len }}
              animate={{ strokeDashoffset: -a.from }}
              transition={
                still
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 90, damping: 20, delay: 0.15 }
              }
            />
          ) : null
        )}
      </svg>
      <p className={styles.ringMid}>
        <b>{levels[3]}</b>
        <span>of {total}</span>
      </p>
      <ul className={styles.ringKey}>
        {[3, 2, 1, 0].map((lvl) => (
          <li key={lvl}>
            <i data-level={lvl} />
            <span>{LEVELS[lvl]}</span>
            <b>{levels[lvl]}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export type Tone = "good" | "warn" | "bad" | "calm";

/** A round mark for a state: a tick, an exclamation or a cross, in its color. */
export function StateMark({ tone, size = 28 }: { tone: Tone; size?: number }) {
  return (
    <svg
      className={styles.stateMark}
      data-tone={tone}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      {tone === "good" ? (
        <path d="M7.600 12.300l3 3 5.800-6.200" />
      ) : tone === "bad" ? (
        <path d="M8.800 8.800l6.400 6.400M15.200 8.800l-6.400 6.400" />
      ) : tone === "warn" ? (
        <path d="M12 7v6.200M12 16.600v.3" />
      ) : (
        <path d="M8 12h8" />
      )}
    </svg>
  );
}
