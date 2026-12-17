// The level marks every portal shares: the student Library's own pips, band, ring and key, with its
// four names and three greens. The classes are the Library's (library.module.css), so there is one
// definition of each mark. They need the Library's `library` class on an ancestor (kitRoot in kit.tsx).
import type { ReactNode } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { LEVELS } from "@/app/dashboard/student/_portal/skills72";
import kit from "./kit.module.css";

export { LEVELS };
/** The top level's place in LEVELS. */
export const TOP = LEVELS.length - 1;

/** A ring cut clean by level: Proficient first, then down the levels. Where two levels meet there is a
 *  hairline in the same colour as the ring's edge. */
export function ringOf(counts: number[]): string {
  const total = counts.reduce((a, b) => a + b, 0) || 1;
  const line = 1.4;
  let at = 0;
  const stops: string[] = [];
  [3, 2, 1, 0].forEach((level) => {
    if (!counts[level]) return;
    const end = at + (counts[level] / total) * 360;
    stops.push(
      `var(--sq-edge) ${at}deg ${at + line}deg`,
      `var(--p${level}) ${at + line}deg ${end}deg`
    );
    at = end;
  });
  return `conic-gradient(from 0deg, ${stops.join(", ")})`;
}

/** A skill's level as three bars, one for each level it climbs. A filled bar glows and shimmers. */
export function Pips({ level }: { level: number }) {
  return (
    <span
      className={lib.pips}
      data-level={level}
      role="img"
      aria-label={LEVELS[level]}
      title={LEVELS[level]}
    >
      {[1, 2, 3].map((n) => (
        <i key={n} data-on={level >= n || undefined} />
      ))}
    </span>
  );
}

const said = (counts: number[]) =>
  [3, 2, 1, 0].map((level) => `${counts[level] ?? 0} ${LEVELS[level]}`).join(", ");

/** One band cut by level, Proficient first. `counts` runs from Not started to Proficient. */
export function LevelBand({ counts }: { counts: number[] }) {
  return (
    <span className={lib.band} role="img" aria-label={said(counts)}>
      {[3, 2, 1, 0].map((level) => (
        <i key={level} data-level={level} style={{ flexGrow: counts[level] ?? 0 }} />
      ))}
    </span>
  );
}

/** The Library's ring, cut by level, with a number in the middle. */
export function LevelRing({ counts, children }: { counts: number[]; children: ReactNode }) {
  return (
    <div className={`${lib.ring} ${kit.levelRing}`} role="img" aria-label={said(counts)}>
      <i style={{ background: ringOf(counts) }} />
      <p>{children}</p>
    </div>
  );
}

/** What each green means, with its count. `only` keeps some levels (top first). */
export function LevelKey({ counts, only = [3, 2, 1, 0] }: { counts: number[]; only?: number[] }) {
  return (
    <ul className={lib.key}>
      {only.map((level) => (
        <li key={level}>
          <span>
            <i data-level={level} />
            {LEVELS[level]}
            <b>{counts[level] ?? 0}</b>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** One square per skill, in the order given: a class's or a student's 72 skills at a glance. */
export function LevelSquares({ skills }: { skills: { name: string; level: number }[] }) {
  return (
    <ul className={kit.squares}>
      {skills.map((s, i) => (
        <li key={i} title={`${s.name}: ${LEVELS[s.level]}`}>
          <i data-level={s.level} role="img" aria-label={`${s.name}: ${LEVELS[s.level]}`} />
        </li>
      ))}
    </ul>
  );
}
