/*
 * When a skill's level moved, from the finished runs that moved it (src/lib/play/server/plan-play.ts saves
 * the move with the run: `level` for a skill set, `moves` for a Daily 10). A student's levels are kept as
 * they stand now, with no history, so this is the only record of when a skill became Platinum. Pure.
 */
import { addDayKey, dayStart, daysBetween } from "@/lib/dates/calendar-days";
import { TOP_LEVEL } from "@/lib/play/mastery";
import { dayKey } from "@/lib/student/streak";
import { currentSkillId, skill72 } from "./ids72";

type Move = { skillId?: string | null; from?: number | null; to?: number | null };
/** A finished run, as far as its level moves go. */
export interface MoveRun {
  completed_at: string;
  level: Move | null;
  moves: Move[] | null;
}

/** A skill that reached Platinum, and the Central day it did. */
export interface Raised {
  name: string;
  day: string;
}

const flat = (runs: readonly MoveRun[]) =>
  runs.flatMap((r) =>
    [...(r.level ? [r.level] : []), ...(r.moves ?? [])].flatMap((m) =>
      m.skillId && typeof m.from === "number" && typeof m.to === "number" && m.from !== m.to
        ? [{ skillId: currentSkillId(m.skillId), from: m.from, to: m.to, at: r.completed_at }]
        : []
    )
  );

/** The skills that are Platinum now, by when each last became so, newest first. One with no recorded move
 *  (a level from before moves were kept) is left out rather than given a made-up day. */
export function raised(
  runs: readonly MoveRun[],
  levelNow: (name: string) => number | undefined
): Raised[] {
  const last = new Map<string, string>();
  for (const m of flat(runs))
    if (m.to === TOP_LEVEL && m.at > (last.get(m.skillId) ?? "")) last.set(m.skillId, m.at);
  return [...last]
    .sort((a, b) => b[1].localeCompare(a[1]))
    .flatMap(([id, at]) => {
      const name = skill72(id)?.name;
      return name && levelNow(name) === TOP_LEVEL ? [{ name, day: dayKey(at) }] : [];
    });
}

/** How many skills ended a day on a higher level than they began it, by the clock of `timeZone`. */
export function improvedOn(runs: readonly MoveRun[], day: string, timeZone?: string): number {
  const net = new Map<string, number>();
  for (const m of flat(runs))
    if (dayKey(m.at, timeZone) === day)
      net.set(m.skillId, (net.get(m.skillId) ?? 0) + m.to - m.from);
  return [...net.values()].filter((by) => by > 0).length;
}

/** How many skills were Platinum at the end of each of the last `days` days, today last: today's true
 *  count, walked back through the moves. */
export function proficientEachDay(
  runs: readonly MoveRun[],
  now: number,
  today: string,
  days: number
): number[] {
  const change = new Array<number>(days).fill(0);
  for (const m of flat(runs)) {
    const at = days - 1 - daysBetween(dayStart(dayKey(m.at)), dayStart(today));
    if (at < 0 || at >= days) continue;
    change[at] += (m.to === TOP_LEVEL ? 1 : 0) - (m.from === TOP_LEVEL ? 1 : 0);
  }
  const out = new Array<number>(days).fill(now);
  for (let i = days - 2; i >= 0; i--) out[i] = Math.max(0, out[i + 1] - change[i + 1]);
  return out;
}

/** The skills raised in the `days` days that end today. */
export const raisedLately = (list: readonly Raised[], today: string, days: number): Raised[] =>
  list.filter((r) => r.day > addDayKey(today, -days));
