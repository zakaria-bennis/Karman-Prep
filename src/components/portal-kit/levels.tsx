// The level marks every portal shares: the student Library's own band, ring and key, with its
// five names and the skill cards' four metals. The classes are the Library's (library.module.css), so there is one
// definition of each mark. They need the Library's `library` class on an ancestor (kitRoot in kit.tsx).
import type { ReactNode } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { CardMark } from "@/app/dashboard/student/_portal/cards/CardMark";
import { LEVELS, TOP, TOP_DOWN } from "@/app/dashboard/student/_portal/skills72";
import kit from "./kit.module.css";

export { LEVELS, TOP };

/** Each level's color: none for Not started, then the four metals (src/app/level-colors.css). */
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

const said = (counts: number[]) =>
  TOP_DOWN.map((level) => `${counts[level] ?? 0} ${LEVELS[level]}`).join(", ");

/** One band cut by level, Platinum first. `counts` runs from Not started to Platinum. */
export function LevelBand({ counts }: { counts: number[] }) {
  return (
    <span className={lib.band} role="img" aria-label={said(counts)}>
      {TOP_DOWN.map((level) => (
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

/** Each level's own card, with its name and its count. `only` keeps some levels (top first). */
export function LevelKey({ counts, only = TOP_DOWN }: { counts: number[]; only?: number[] }) {
  return (
    <ul className={lib.key}>
      {only.map((level) => (
        <li key={level}>
          <span>
            <CardMark level={level} size={22} />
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
