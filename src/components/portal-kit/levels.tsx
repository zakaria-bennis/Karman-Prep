// The level marks every portal shares: the student Library's own band, ring and key, with its
// five names and four shades of blue. The classes are the Library's (library.module.css), so there is one
// definition of each mark. They need the Library's `library` class on an ancestor (kitRoot in kit.tsx).
import type { ReactNode } from "react";
import { CardMark } from "@/app/dashboard/student/_portal/cards/CardMark";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { LEVELS, PLACES, TOP, TOP_DOWN } from "@/app/dashboard/student/_portal/skills72";
import { standingOf, type Standing } from "@/lib/play/mastery";
import kit from "./kit.module.css";

export { LEVELS, TOP };

/** Each level's color: none for Not started, then the four blues (src/app/level-colors.css). */
const SHADE = ["--p0", "--level-bronze", "--level-silver", "--level-gold", "--level-platinum"];

/** A ring cut clean by level: Platinum first, then down the levels. Where two levels meet there is a
 *  hairline in the same colour as the ring's edge. */
export function ringOf(counts: number[]): string {
  const total = counts.reduce((a, b) => a + b, 0) || 1;
  const line = 1.4;
  let at = 0;
  const stops: string[] = [];
  TOP_DOWN.forEach((level) => {
    if (!counts[level]) return;
    const end = at + (counts[level] / total) * 360;
    stops.push(
      `var(--sq-edge) ${at}deg ${at + line}deg`,
      `var(${SHADE[level]}) ${at + line}deg ${end}deg`
    );
    at = end;
  });
  return `conic-gradient(from 0deg, ${stops.join(", ")})`;
}

/** How many stand in each place, the lowest first. `begun`: how many of those at level 0 are in progress. */
const placed = ([none = 0, ...rest]: number[], begun: number) => [none - begun, begun, ...rest];

/** In progress is told from Not started where it was counted. */
const said = (counts: number[], begun?: number) =>
  begun === undefined
    ? TOP_DOWN.map((level) => `${counts[level] ?? 0} ${LEVELS[level]}`).join(", ")
    : PLACES.map(({ name, at }) => `${placed(counts, begun)[at] ?? 0} ${name}`).join(", ");

/** One band cut by level, Platinum first. `counts` runs from Not started to Platinum. */
export function LevelBand({ counts, begun }: { counts: number[]; begun?: number }) {
  return (
    <span className={lib.band} role="img" aria-label={said(counts, begun)}>
      {TOP_DOWN.map((level) => (
        <i key={level} data-level={level} style={{ flexGrow: counts[level] ?? 0 }} />
      ))}
    </span>
  );
}

/** The Library's ring, cut by level, with a number in the middle. */
export function LevelRing({
  counts,
  begun,
  children,
}: {
  counts: number[];
  begun?: number;
  children: ReactNode;
}) {
  return (
    <div className={`${lib.ring} ${kit.levelRing}`} role="img" aria-label={said(counts, begun)}>
      <i style={{ background: ringOf(counts) }} />
      <p>{children}</p>
    </div>
  );
}

/** Each place a skill can stand, with its mark and its count, the best first. `begun`: how many of those at level 0
 *  are in progress. */
export function LevelKey({ counts, begun }: { counts: number[]; begun: number }) {
  const by = placed(counts, begun);
  return (
    <ul className={lib.key}>
      {PLACES.map(({ name, at, level }) => (
        <li key={name}>
          <span>
            <CardMark level={level} size={20} />
            {name}
            <b>{by[at] ?? 0}</b>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** One square per skill, in the order given: a class's or a student's skills at a glance. */
export function LevelSquares({ skills }: { skills: ({ name: string } & Standing)[] }) {
  return (
    <ul className={kit.squares}>
      {skills.map((s, i) => (
        <li key={i} title={`${s.name}: ${standingOf(s)}`}>
          <i data-level={s.level} role="img" aria-label={`${s.name}: ${standingOf(s)}`} />
        </li>
      ))}
    </ul>
  );
}
