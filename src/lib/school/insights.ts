/*
 * What a teacher needs to see in ten seconds, worked out from a class's practice. Pure arithmetic over
 * practice answers (skill ids, right or wrong, times) and each student's levels on the 72 skills; no
 * question ids or text ever reach here.
 *
 *   weekOf      a student's last seven days: questions answered, right, days practiced
 *   stuckOn     the one of the 72 a student keeps missing lately (at least 4 tries, under half right)
 *   needOf      the group a student is in: stuck, not practicing, new, on track
 *   classMap    each of the 72 across a class: how many students at each level
 *   weakest     the skill to assign next: the class's lowest recent accuracy, else its lowest level
 *   weeklySeries  active students and questions per week, for the school page
 */
import type { PracticeAnswer } from "@/lib/progress-glance/levels";
import { skill72 } from "@/lib/skills/ids72";
import { DOMAINS72, target72, type Domain72Levels } from "./skills72";

const DAY = 86_400_000;

/** The one of the 72 an answer counts toward, or null when the bridge files it nowhere. */
export function skillOfAnswer(a: PracticeAnswer): string | null {
  return (a.subSkillId && target72(a.subSkillId)) || target72(a.skillId);
}

export interface Week {
  answered: number;
  right: number;
  /** Distinct days with an answer, 0 to 7. */
  days: number;
}

export function weekOf(answers: readonly PracticeAnswer[], now: Date): Week {
  const since = now.getTime() - 7 * DAY;
  const days = new Set<string>();
  let answered = 0;
  let right = 0;
  for (const a of answers) {
    const t = Date.parse(a.at);
    if (!(t >= since && t <= now.getTime())) continue;
    answered += 1;
    if (a.correct) right += 1;
    days.add(a.at.slice(0, 10));
  }
  return { answered, right, days: days.size };
}

export interface Stuck {
  skillId: string;
  name: string;
  right: number;
  total: number;
}

/** Tries on each of the 72 since a time: right and total. */
function tally(answers: readonly PracticeAnswer[], since: number) {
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
      best = { skillId, name: skill72(skillId)?.name ?? skillId, right: t.right, total: t.total };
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
  /** Students at Not started, Learning, Understanding and Proficient. */
  counts: [number, number, number, number];
  /** 0 to 3: the class's mean level. */
  mean: number;
}

export interface DomainRow {
  id: string;
  label: string;
  section: string;
  skills: SkillCell[];
}

/** Each of the 72 across a class, by Domain in the Library's order. */
export function classMap(students: readonly { domains: readonly Domain72Levels[] }[]): DomainRow[] {
  return DOMAINS72.map((d) => ({
    id: d.id,
    label: d.label,
    section: d.section,
    skills: d.skills.map((k) => {
      const counts: [number, number, number, number] = [0, 0, 0, 0];
      for (const s of students) {
        const level = s.domains
          .find((x) => x.id === d.id)
          ?.skills.find((x) => x.id === k.id)?.level;
        counts[level ?? 0] += 1;
      }
      const n = students.length;
      const mean = n ? (counts[1] + counts[2] * 2 + counts[3] * 3) / n : 0;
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
  /** Students still below Understanding on it. */
  below: number;
}

/**
 * The skill to assign next. First choice: the lowest share right across the class over the last 21
 * days, among skills with at least 6 class tries and under 70% right. Otherwise the lowest mean level
 * among skills someone has started. Skills with open homework are skipped. Null with no practice.
 */
export function weakest(
  map: readonly DomainRow[],
  answersByStudent: readonly (readonly PracticeAnswer[])[],
  now: Date,
  skip: ReadonlySet<string> = new Set()
): Suggestion | null {
  const cells = new Map(map.flatMap((d) => d.skills.map((k) => [k.id, { k, d }] as const)));
  const all = new Map<string, { right: number; total: number }>();
  for (const answers of answersByStudent) {
    for (const [id, t] of tally(answers, now.getTime() - 21 * DAY)) {
      const row = all.get(id) ?? { right: 0, total: 0 };
      row.right += t.right;
      row.total += t.total;
      all.set(id, row);
    }
  }
  const make = (id: string, right: number, total: number): Suggestion | null => {
    const cell = cells.get(id);
    if (!cell) return null;
    const c = cell.k.counts;
    return {
      skillId: id,
      name: cell.k.name,
      domain: cell.d.label,
      right,
      total,
      below: c[0] + c[1],
    };
  };
  let pick: { id: string; share: number; total: number } | null = null;
  for (const [id, t] of all) {
    if (skip.has(id) || t.total < 6 || t.right / t.total >= 0.7) continue;
    const share = t.right / t.total;
    if (!pick || share < pick.share || (share === pick.share && t.total > pick.total))
      pick = { id, share, total: t.total };
  }
  if (pick) {
    const t = all.get(pick.id)!;
    return make(pick.id, t.right, t.total);
  }
  let low: SkillCell | null = null;
  for (const d of map)
    for (const k of d.skills) {
      if (skip.has(k.id) || k.counts[0] === k.counts.reduce((a, b) => a + b, 0)) continue;
      if (k.mean >= 3) continue;
      if (!low || k.mean < low.mean) low = k;
    }
  return low ? make(low.id, all.get(low.id)?.right ?? 0, all.get(low.id)?.total ?? 0) : null;
}

export interface WeekPoint {
  /** YYYY-MM-DD, the Monday the week starts (UTC). */
  start: string;
  active: number;
  answered: number;
}

/** Monday 00:00 UTC of the week holding `t`. */
function mondayOf(t: number): number {
  const d = new Date(t);
  const day = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day);
}

/** The last `weeks` weeks, oldest first: students with at least one answer, and questions answered. */
export function weeklySeries(
  answersByStudent: readonly (readonly PracticeAnswer[])[],
  now: Date,
  weeks = 8
): WeekPoint[] {
  const thisWeek = mondayOf(now.getTime());
  const starts = Array.from({ length: weeks }, (_, i) => thisWeek - (weeks - 1 - i) * 7 * DAY);
  const points = starts.map((s) => ({
    start: new Date(s).toISOString().slice(0, 10),
    active: 0,
    answered: 0,
  }));
  for (const answers of answersByStudent) {
    const seen = new Set<number>();
    for (const a of answers) {
      const i = starts.indexOf(mondayOf(Date.parse(a.at)));
      if (i < 0) continue;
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
    const m = r.completedAt.slice(0, 7);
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
