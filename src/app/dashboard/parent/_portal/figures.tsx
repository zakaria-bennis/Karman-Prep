// The parent portal's figures, each one the portals' shared kit (src/components/portal-kit) fed with
// this child's numbers: the week as bars by day, the road from the starting score to the target as
// the one bar, and the 72 skills as the Library's own ring. Only the state mark is drawn here.
import { DayBars, Meter } from "@/components/portal-kit/kit";
import { LevelKey, LevelRing } from "@/components/portal-kit/levels";
import { clock } from "@/app/dashboard/student/_portal/progressStats";
import { lastSevenWeekdays, type ChildView } from "@/lib/parent/view";
import styles from "./styles";

const LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

/** The last seven days, today last: each bar as tall as that day's minutes. */
export function WeekBars({ child }: { child: ChildView }) {
  const log = child.student.log ?? [];
  const weekdays = lastSevenWeekdays(Date.now());
  const bars = Array.from({ length: 7 }, (_, i) => {
    const entry = log.find((d) => d.day === child.student.days - 6 + i);
    // a day with answers and no clocked minute still counts as a minute of practice
    const minutes = entry?.minutes || (entry?.questions ? 1 : 0);
    return { name: LETTERS[weekdays[i]], value: minutes, say: minutes ? clock(minutes) : "" };
  });
  return <DayBars tall bars={bars} label="Minutes practiced, last 7 days" />;
}

/** The road from the starting score to the target, with today's score on it. */
export function ScoreRoad({
  start,
  now,
  target,
}: {
  /** The guarantee's official start: the only number a bar is ever drawn from. */
  start: number;
  now: number;
  target: number | null;
}) {
  const end = target ?? Math.max(now, start) + 100;
  const share = (now - start) / Math.max(1, end - start);
  return (
    <div className={styles.road}>
      <Meter value={share} label={`From ${start} to ${now}${target ? `, target ${target}` : ""}`} />
      <p className={styles.roadEnds}>
        <span>
          Start <b>{start}</b>
        </span>
        {target ? (
          <span>
            Target <b>{target}</b>
          </span>
        ) : null}
      </p>
    </div>
  );
}

/** With no official start, the first exam as a plain fact in the road's own space: no bar and no
 *  gain, since there is no target to measure toward, and the card keeps its size. */
export function FirstExamLine({ first }: { first: number }) {
  return (
    <div className={styles.road}>
      <span className={styles.roadSpace} aria-hidden="true" />
      <p className={styles.roadEnds}>
        <span>
          First exam <b>{first}</b>
        </span>
      </p>
    </div>
  );
}

/** How many of the 72 skills sit at each level, Not started first. */
export function levelsOf(child: ChildView): number[] {
  const levels = [0, 0, 0, 0];
  for (const s of child.skills) s.levels.forEach((n, i) => (levels[i] += n));
  return levels;
}

/** The 72 skills as the Library's ring, Proficient in the middle, with its key. */
export function SkillRing({ child }: { child: ChildView }) {
  const levels = levelsOf(child);
  return (
    <div className={styles.skillRing}>
      <LevelRing counts={levels}>
        <b>{levels[3]}</b>
        Proficient
      </LevelRing>
      <LevelKey counts={levels} />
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
