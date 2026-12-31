/*
 * What a teacher needs to see in ten seconds, worked out from a class's practice. Pure arithmetic over
 * practice answers (skill ids, right or wrong, times) and each student's levels on the skills; no
 * question ids or text ever reach here.
 *
 *   weekOf      a student's last seven days: questions answered, right, days practiced, each day
 *   stuckOn     the one of the skills a student keeps missing lately (at least 4 tries, under half right)
 *   needOf      the group a student is in: stuck, not practicing, new, on track
 *   classMap    each of the skills across a class: how many students at each level
 *   suggest     the skills to assign next: the class's lowest recent accuracy, then its lowest levels
 *   weeklySeries  active students and questions per week, for the school page
 */
import type { PracticeAnswer } from "@/lib/progress-glance/levels";
import { LEVEL_NAMES } from "@/lib/play/mastery";
import { skill72 } from "@/lib/skills/ids72";
import { addDays, centralDay } from "@/lib/student/homework-model";
import { DOMAINS72, target72, type Domain72Levels } from "./skills72";

export const DAY = 86_400_000;

/** The one of the skills an answer counts toward, or null when the bridge files it nowhere. */
export function skillOfAnswer(a: PracticeAnswer): string | null {
  return (a.subSkillId && filed(a.subSkillId)) || filed(a.skillId);
}

// a class's answers repeat a few hundred ids thousands of times: each is looked up once
const FILED = new Map<string, string | null>();
function filed(raw: string): string | null {
  let id = FILED.get(raw);
  if (id === undefined) FILED.set(raw, (id = target72(raw)));
  return id;
}

export interface Week {
  answered: number;
  right: number;
  /** Distinct days with an answer, 0 to 7. */
  days: number;
  /** Questions answered on each of the seven days, today last. */
  byDay: number[];
}

/** The seven Central calendar days that end today (YYYY-MM-DD), today last. */
export function weekDays(now: Date): string[] {
  const today = centralDay(now.getTime());
  return Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
}

export function weekOf(answers: readonly PracticeAnswer[], now: Date): Week {
  const days = weekDays(now);
  // a day more than the seven, so only the few answers near the edge are placed on a calendar day
  const since = now.getTime() - 8 * DAY;
  const byDay = days.map(() => 0);
  let answered = 0;
  let right = 0;
  for (const a of answers) {
    const t = Date.parse(a.at);
    if (!(t >= since && t <= now.getTime())) continue;
    const i = days.indexOf(centralDay(a.at));
    if (i < 0) continue;
    byDay[i] += 1;
    answered += 1;
    if (a.correct) right += 1;
  }
  return { answered, right, days: byDay.filter(Boolean).length, byDay };
}

export interface Stuck {
  skillId: string;
  name: string;
  right: number;
  total: number;
}

/** Tries on each of the skills since a time: right and total. */
export function tally(answers: readonly PracticeAnswer[], since: number) {
  const out = new Map<string, { right: number; total: number; last: number }>();
  for (const a of answers) {
    const t = Date.parse(a.at);
    if (!(t >= since)) continue;
    const id = skillOfAnswer(a);
    if (!id) continue;
    const row = out.get(id) ?? { right: 0, total: 0, last: 0 };
    row.total += 1;
    if (a.correct) row.right += 1;
    row.last = Math.max(row.last, t);
    out.set(id, row);
  }
  return out;
}

/**
 * The skill a student keeps missing over the last `days` (14): at least `min` (4) tries and under half
 * right. The lowest share right wins; a tie goes to more tries. Null when nothing qualifies.
 */
export function stuckOn(
  answers: readonly PracticeAnswer[],
  now: Date,
  { days = 14, min = 4 }: { days?: number; min?: number } = {}
): Stuck | null {
  let best: Stuck | null = null;
  for (const [skillId, t] of tally(answers, now.getTime() - days * DAY)) {
    if (t.total < min || t.right * 2 >= t.total) continue;
    const share = t.right / t.total;
    const bestShare = best ? best.right / best.total : 2;
    if (share < bestShare || (share === bestShare && best && t.total > best.total)) {
      best = {
        skillId,
        name: skill72(skillId)?.name ?? skillId,
        right: t.right,
        total: t.total,
      };
    }
  }
  return best;
}

export type Need = "stuck" | "idle" | "new" | "steady";

/**
 * Which group a student belongs in. Stuck comes first (they are practicing and it is not working);
 * then nobody practicing for seven days, except a student who joined in the last three days ("new").
 */
export function needOf(
  s: { stuck: Stuck | null; lastPracticedAt: string | null; joinedAt: string },
  now: Date
): Need {
  if (s.stuck) return "stuck";
  const last = s.lastPracticedAt ? Date.parse(s.lastPracticedAt) : 0;
  if (now.getTime() - last <= 7 * DAY) return "steady";
  return now.getTime() - Date.parse(s.joinedAt) <= 3 * DAY ? "new" : "idle";
}

export interface SkillCell {
  id: string;
  name: string;
  /** Students at each level, Not started to Platinum. */
  counts: number[];
  /** 0 to 4: the class's mean level. */
  mean: number;
}

export interface DomainRow {
  id: string;
  label: string;
  section: string;
  skills: SkillCell[];
}

/** Each skill across a class, by Domain in the Library's order. */
export function classMap(students: readonly { domains: readonly Domain72Levels[] }[]): DomainRow[] {
  return DOMAINS72.map((d) => ({
    id: d.id,
    label: d.label,
    section: d.section,
    skills: d.skills.map((k) => {
      const counts = LEVEL_NAMES.map(() => 0);
      for (const s of students) {
        const level = s.domains
          .find((x) => x.id === d.id)
          ?.skills.find((x) => x.id === k.id)?.level;
        counts[level ?? 0] += 1;
      }
      const n = students.length;
      const mean = n ? counts.reduce((sum, c, level) => sum + c * level, 0) / n : 0;
      return { id: k.id, name: k.name, counts, mean };
    }),
  }));
}

export interface Suggestion {
  skillId: string;
  name: string;
  domain: string;
  /** Why: the class's recent tries on it, when that is the reason. */
  right: number;
  total: number;
  /** Students still below Silver on it. */
  below: number;
  /** How many students miss it, when it is the skill to teach (teach.ts lessonFor). */
  miss?: number;
}

/** The class's share right on each skill over the last 21 days, for those with at least 6 tries. */
export function sharesOf(
  answersByStudent: readonly (readonly PracticeAnswer[])[],
  now: Date
): Map<string, number> {
  const all = tally(answersByStudent.flat(), now.getTime() - 21 * DAY);
  return new Map(
    [...all].flatMap(([id, t]) => (t.total >= 6 ? [[id, t.right / t.total] as const] : []))
  );
}

/**
 * The skills to assign next, the first one first. Ahead: the lowest shares right across the class over
 * the last 21 days, among skills with at least 6 class tries by three students or more, and under 70% right. After them: the
 * lowest mean levels among skills someone has started. Skills with open homework are skipped. None with
 * no practice.
 */
export function suggest(
  map: readonly DomainRow[],
  answersByStudent: readonly (readonly PracticeAnswer[])[],
  now: Date,
  skip: ReadonlySet<string> = new Set(),
  most = 3
): Suggestion[] {
  const cells = new Map(map.flatMap((d) => d.skills.map((k) => [k.id, { k, d }] as const)));
  const all = new Map<string, { right: number; total: number; who: number }>();
  // a few answers of one student say nothing about a class
  const enough = Math.min(3, answersByStudent.length);
  for (const answers of answersByStudent) {
    for (const [id, t] of tally(answers, now.getTime() - 21 * DAY)) {
      const row = all.get(id) ?? { right: 0, total: 0, who: 0 };
      row.right += t.right;
      row.total += t.total;
      row.who += 1;
      all.set(id, row);
    }
  }
  const share = (id: string) => all.get(id)!.right / all.get(id)!.total;
  const missed = [...all.entries()]
    .filter(
      ([id, t]) =>
        cells.has(id) && !skip.has(id) && t.total >= 6 && t.who >= enough && share(id) < 0.7
    )
    .sort(([x, a], [y, b]) => share(x) - share(y) || b.total - a.total)
    .map(([id]) => id);
  const low = [...cells.values()]
    .filter(({ k }) => !skip.has(k.id) && k.mean > 0 && k.mean < 3 && !missed.includes(k.id))
    // a sort keeps the Library's order where two are level
    .sort((x, y) => x.k.mean - y.k.mean)
    .map(({ k }) => k.id);
  return [...missed, ...low].slice(0, most).map((id) => {
    const { k, d } = cells.get(id)!;
    return {
      skillId: id,
      name: k.name,
      domain: d.label,
      right: all.get(id)?.right ?? 0,
      total: all.get(id)?.total ?? 0,
      below: k.counts[0] + k.counts[1],
    };
  });
}

export interface WeekPoint {
  /** YYYY-MM-DD, the first of the week's seven days (Central). */
  start: string;
  active: number;
  answered: number;
}

/**
 * The last `weeks` weeks, oldest first: students with at least one answer, and questions answered.
 * The last week is the seven days that end today, as weekOf's is, so it says the same number.
 */
export function weeklySeries(
  answersByStudent: readonly (readonly PracticeAnswer[])[],
  now: Date,
  weeks = 8
): WeekPoint[] {
  const today = centralDay(now.getTime());
  const points = Array.from({ length: weeks }, (_, i) => ({
    start: addDays(today, (i - weeks + 1) * 7 - 6),
    active: 0,
    answered: 0,
  }));
  for (const answers of answersByStudent) {
    const seen = new Set<number>();
    for (const a of answers) {
      const day = centralDay(a.at);
      if (day > today || day < points[0].start) continue;
      const i = points.findLastIndex((p) => p.start <= day);
      points[i].answered += 1;
      seen.add(i);
    }
    for (const i of seen) points[i].active += 1;
  }
  return points;
}

export interface MonthScore {
  /** YYYY-MM */
  month: string;
  average: number;
  exams: number;
}

/** Finished full-length exams' totals, averaged by the month they were finished, oldest first. */
export function examMonths(rows: readonly { completedAt: string; total: number }[]): MonthScore[] {
  const by = new Map<string, number[]>();
  for (const r of rows) {
    if (!Number.isFinite(r.total)) continue;
    const m = centralDay(r.completedAt).slice(0, 7);
    by.set(m, [...(by.get(m) ?? []), r.total]);
  }
  return [...by.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, totals]) => ({
      month,
      average: Math.round(totals.reduce((a, b) => a + b, 0) / totals.length / 10) * 10,
      exams: totals.length,
    }));
}
