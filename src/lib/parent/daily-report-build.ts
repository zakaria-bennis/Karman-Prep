/*
 * The daily report for parents (founder, 2026-11-11, PRODUCT.md "Operating Context"): parents on
 * the Cohort, Private tutoring and Pro plans get the day's practice and a note from the tutor. This
 * file is pure: it turns rows the loader read (daily-report.ts) into the report the portal's Day page
 * and the evening email both show, so the two always match. The day's tasks are today.ts's.
 *
 * Counts, minutes and skill names only. Never a question or an answer.
 */
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { dayKeyIn, safeTimeZone } from "@/lib/daily-ten/day";
import { BRIDGE } from "@/lib/portal/skill-bridge";
import { skill72 } from "@/lib/skills/ids72";
import { subSkillTitle } from "@/lib/subskills/taxonomy";

/** One saved answer, from catalog practice, the quiz flows, an exam or the challenge. */
export interface ReportAnswerRow {
  /** Empty for an exam's or the challenge's: counted in the day, in no skill's row. */
  skillId: string;
  /** The question's sub-skill; its name follows it. */
  subSkillId: string;
  correct: boolean;
  /** ISO time it was answered. */
  at: string;
  seconds: number;
}

/** A piece a tutor or a teacher set, and when it was finished. */
export interface ReportHomeworkRow {
  title: string;
  /** YYYY-MM-DD */
  dueOn: string;
  /** ISO time it was finished; null while open. */
  completedAt: string | null;
}

/** A note the tutor wrote for the family after a session. */
export interface ReportNoteRow {
  body: string;
  from: string | null;
  at: string;
}

export interface DailyReportRows {
  answers: readonly ReportAnswerRow[];
  homework: readonly ReportHomeworkRow[];
  notes: readonly ReportNoteRow[];
}

export interface ReportSkill {
  /** The portal's own name for the skill, one row each. */
  label: string;
  answered: number;
  correct: number;
}

export interface DailyReport {
  /** YYYY-MM-DD in `timeZone`. */
  day: string;
  timeZone: string;
  isToday: boolean;
  minutes: number;
  answered: number;
  correct: number;
  /** Whole percent right, or null with no answers. */
  accuracy: number | null;
  /** Most answered first. */
  skills: ReportSkill[];
  /** What a tutor or a teacher set that was finished that day though it was due on another: today.ts lists
   *  only the day's own. */
  early: { title: string; dueOn: string }[];
  /** The tutor's note last written that day, if any. */
  tutorNote: { body: string; from: string | null; at: string } | null;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar day written YYYY-MM-DD. */
export function isDayKey(value: string | null | undefined): value is string {
  if (!value || !DAY_RE.test(value)) return false;
  const d = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** The day `n` days after `day` (negative for before). */
export function shiftDay(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "Thursday, November 12" for a day key. */
export function dayLabel(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * The day to show: the requested one when it is a real day no later than today, else today, in
 * `zone`, the student's own (Central time when none is stored or it is invalid).
 */
export function resolveReportDay(
  requested: string | null | undefined,
  zone: string | null | undefined,
  now: Date
): { day: string; today: string; timeZone: string } {
  const timeZone = safeTimeZone(zone);
  const today = dayKeyIn(now, timeZone);
  const day = isDayKey(requested) && requested <= today ? requested : today;
  return { day, today, timeZone };
}

const CATALOG_LABEL = new Map(CATALOG_SKILLS.map((s) => [s.id, s.label]));

/** Every sub-skill that one of the portal's skills alone reads, by that skill's name. */
const PORTAL_NAME = new Map<string, string | null>();
for (const [id, subs] of Object.entries(BRIDGE))
  for (const sub of subs)
    PORTAL_NAME.set(sub, PORTAL_NAME.has(sub) ? null : (skill72(id)?.name ?? null));

/** The name the rest of the portal has for it, so a parent never meets two names for one skill. */
export const skillName = (subSkillId: string, skillId: string): string =>
  skill72(subSkillId)?.name ??
  PORTAL_NAME.get(subSkillId) ??
  subSkillTitle(subSkillId) ??
  subSkillTitle(skillId) ??
  CATALOG_LABEL.get(skillId) ??
  "A skill";

function ms(at: string): number {
  return Date.parse(at);
}

function skillsOf(answers: readonly ReportAnswerRow[]): ReportSkill[] {
  const out = new Map<string, ReportSkill>();
  for (const a of answers) {
    if (!a.skillId && !a.subSkillId) continue;
    const label = skillName(a.subSkillId || a.skillId, a.skillId);
    const s = out.get(label) ?? { label, answered: 0, correct: 0 };
    s.answered += 1;
    s.correct += a.correct ? 1 : 0;
    out.set(label, s);
  }
  return [...out.values()].sort(
    (a, b) => b.answered - a.answered || a.label.localeCompare(b.label)
  );
}

export function buildDailyReport(
  rows: DailyReportRows,
  opts: { day: string; timeZone: string; now: Date }
): DailyReport {
  const timeZone = safeTimeZone(opts.timeZone);
  const { day } = opts;
  const dayOf = (at: string) => dayKeyIn(new Date(at), timeZone);
  const ofDay = rows.answers.filter((a) => Number.isFinite(ms(a.at)) && dayOf(a.at) === day);
  const answered = ofDay.length;
  const correct = ofDay.filter((a) => a.correct).length;
  const seconds = ofDay.reduce((sum, a) => sum + Math.max(0, a.seconds || 0), 0);
  const note = rows.notes
    .filter((n) => n.body.trim() && Number.isFinite(ms(n.at)) && dayOf(n.at) === day)
    .sort((a, b) => ms(b.at) - ms(a.at))[0];

  return {
    day,
    timeZone,
    isToday: day === dayKeyIn(opts.now, timeZone),
    minutes: Math.round(seconds / 60),
    answered,
    correct,
    accuracy: answered ? Math.round((correct / answered) * 100) : null,
    skills: skillsOf(ofDay),
    early: rows.homework
      .filter((h) => h.completedAt && dayOf(h.completedAt) === day && h.dueOn !== day)
      .map(({ title, dueOn }) => ({ title, dueOn }))
      .sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.title.localeCompare(b.title)),
    tutorNote: note ? { ...note, body: note.body.trim() } : null,
  };
}

/*
 * Who gets the daily report: the Cohort, Private tutoring and Pro plans (founder, 2026-11-11), and Pro from an
 * outside tutor's code, whose parents have the whole parent portal (founder, 2026-12-31).
 * Plan ids come from `getPlan` (src/lib/plans); older rows still carry a `subscriptions.tier`
 * (the names guarantee.ts reads), so an active one of those counts too.
 */
export const DAILY_REPORT_PLAN_IDS = ["pro", "cohort", "private-10", "private-20"] as const;
const LEGACY_TIERS = new Set([
  "pro",
  "group",
  "small_group",
  "cohort",
  "private",
  "private-10",
  "private-20",
  "elite",
]);
const LIVE_STATUSES = new Set(["active", "trialing"]);

export function hasDailyReport(
  planIds: readonly string[],
  legacy: { tier: string | null; status: string | null } | null = null,
  /** Their Pro comes from an outside tutor's code (proFromTutor, plans/plan-data.ts). */
  fromTutor: boolean = false
): boolean {
  if (fromTutor) return true;
  if (planIds.some((id) => (DAILY_REPORT_PLAN_IDS as readonly string[]).includes(id))) return true;
  return !!legacy?.tier && LEGACY_TIERS.has(legacy.tier) && LIVE_STATUSES.has(legacy.status ?? "");
}
