// The study plan the level check ends in (founder, 2026-12-21: "truly a real study plan": it starts
// from the level check, covers all the skills, schedules full-length exams, and bends to the days
// the student can study). Pure: what is known about the student goes in, a day-by-day plan and a
// calendar file come out. The same function serves the portal later: `known` then carries each
// skill's level from everything the student has done, not only the level check.
//   - It starts tomorrow and runs to the SAT (16 weeks at most); with no SAT date it is 8 weeks.
//   - The hours a week they gave say how many new skills a study day takes (one to three); they choose the
//     days. How long a day is comes from its work (minutes.ts), never from the hours.
//   - Skills come in this order: the ones just missed (the most missed first), then the ones never
//     tested, then the ones answered right. A skill already Gold or Platinum is left out. When every skill
//     has had its turn, the missed ones come round again.
//   - A math class orders the skills not tested yet, and says which start with a set (classes.ts).
//   - A study day holds what the portal gives on it (engine.ts): the Daily 10, the Challenge, and up to
//     three more: a lesson for each new skill, a set for one they already know, and the sets that
//     follow the lessons of the days before.
//   - A full-length exam (2 hours 25 minutes with its break) is on Saturday, or their last study day, in week 1 and
//     every second week after; the next study day reviews it. The last week has no exam.
//   - The two study days before the SAT are light review, and the day before it is rest.
// Times are the student's own clock ("floating" in the calendar file), so no time zone is guessed.
import { SKILLS72 } from "@/lib/skills/ids72";
import { mathInOrder, ordersMath, taught, type Classes } from "./classes";
import {
  CHALLENGE_MINUTES,
  DAILY_MINUTES,
  EXAM_MINUTES,
  LESSON_MINUTES,
  MOST_NEW,
  REVIEW_MINUTES,
  setMinutes,
} from "./minutes";

export interface PlanSkill {
  id: string;
  name: string;
}
export type PlanDayKind = "practice" | "exam" | "review" | "light" | "rest" | "sat";
/** One piece of a day's work, and how long it takes. */
export interface PlanWork {
  type: "daily" | "challenge" | "lesson" | "set" | "review" | "exam";
  skill?: PlanSkill;
  minutes: number;
}
export interface PlanDay {
  /** Local day, YYYY-MM-DD. */
  day: string;
  kind: PlanDayKind;
  /** The whole day: the sum of its work. */
  minutes: number;
  /** The skills that are new that day. */
  skills: PlanSkill[];
  work: PlanWork[];
}
export interface PlanWeek {
  n: number;
  days: PlanDay[];
}
export interface StudyPlan {
  weeks: PlanWeek[];
  /** Their SAT, when they gave a date that is still ahead. */
  satDay: string | null;
  /** The weekdays they study, 0 (Sunday) to 6. */
  studyDays: number[];
  /** Minutes of a study day on average, exam days counted. */
  average: number;
  exams: number;
  /** How many of the skills the plan reaches, and how many it had to reach. */
  covered: number;
  toCover: number;
}
/** What is known about one skill: how the level check went on it, and its level (0 to 4) if any. */
export interface KnownSkill {
  id: string;
  right?: number;
  total?: number;
  level?: number;
}

/** A new skill for each half hour they have: its lesson, then its set, beside the Daily 10. */
const SKILL_MINUTES = 30;
const MAX_WEEKS = 16;
const NO_DATE_WEEKS = 8;
const PROFICIENT = 3;

/** Minutes a week from the hours picked in the plan questions (2, 5, 8 or 12). */
export function weeklyMinutes(hours: number | null): number {
  if (hours === null || !Number.isFinite(hours)) return 300;
  return hours <= 3 ? 150 : hours <= 6 ? 300 : hours <= 10 ? 510 : 720;
}

/** The days a student studies until they choose their own: enough days that one is about an hour
 *  (founder, 2026-12-21: "an hour a day on average of prep"). */
export function defaultStudyDays(hours: number | null): number[] {
  const weekly = weeklyMinutes(hours);
  if (weekly <= 150) return [1, 3, 6];
  if (weekly <= 300) return [1, 2, 3, 4, 6];
  return [0, 1, 2, 3, 4, 6];
}

const pad = (n: number) => String(n).padStart(2, "0");
export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dateOf = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const plus = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
const five = (n: number) => Math.round(n / 5) * 5;

/** The skills in the order the plan takes them, without the ones already Gold or Platinum. */
export function skillOrder(
  known: readonly KnownSkill[],
  classes?: Classes | null
): { list: PlanSkill[]; missed: number } {
  const by = new Map(known.map((k) => [k.id, k]));
  const rank = (id: string) => {
    const k = by.get(id);
    if (!k || !k.total) return 1; // never tested
    return k.right! < k.total ? 0 : 2;
  };
  const missedOf = (id: string) => (by.get(id)?.total ?? 0) - (by.get(id)?.right ?? 0);
  const open = SKILLS72.filter((x) => (by.get(x.id)?.level ?? 0) < PROFICIENT);
  // inside each group Reading and Writing and Math take turns, so no week is all one section
  const turns = (ids: typeof open) => {
    const rw = ids.filter((x) => x.section === "Reading and Writing");
    const all = ids.filter((x) => x.section === "Math");
    const math = ordersMath(classes) ? mathInOrder(all, classes!) : all;
    const out: typeof open = [];
    for (let i = 0; i < Math.max(rw.length, math.length); i++) {
      if (rw[i]) out.push(rw[i]);
      if (math[i]) out.push(math[i]);
    }
    return out;
  };
  // a miss on what no class has taught yet waits with the others of that class (classes.ts)
  const waits = (id: string) => rank(id) === 0 && taught(id, classes) === "later";
  const missed = open
    .filter((x) => rank(x.id) === 0 && !waits(x.id))
    .sort((a, b) => missedOf(b.id) - missedOf(a.id));
  const list = [
    ...missed,
    ...turns(open.filter((x) => rank(x.id) === 1 || waits(x.id))),
    ...turns(open.filter((x) => rank(x.id) === 2)),
  ].map((x) => ({ id: x.id, name: x.name }));
  return { list, missed: missed.length };
}

export function buildPlan(input: {
  known: readonly KnownSkill[];
  today: Date;
  /** YYYY-MM-DD, or null when they gave none. */
  satDate: string | null;
  hours: number | null;
  /** Their math and English classes, when they told us. */
  classes?: Classes | null;
  /** The weekdays they chose to study, 0 (Sunday) to 6; the default follows their hours. */
  studyDays?: readonly number[];
}): StudyPlan {
  const weekly = weeklyMinutes(input.hours);
  const chosen = [...new Set(input.studyDays ?? defaultStudyDays(input.hours))]
    .filter((d) => d >= 0 && d <= 6)
    .sort((a, b) => a - b);
  const studyDays = chosen.length ? chosen : defaultStudyDays(input.hours);
  const examDay = studyDays.includes(6) ? 6 : studyDays[studyDays.length - 1];
  const start = plus(input.today, 1);
  const sat = input.satDate && /^\d{4}-\d{2}-\d{2}$/.test(input.satDate) ? input.satDate : null;
  const daysLeft = sat ? Math.round((dateOf(sat).getTime() - start.getTime()) / 86_400_000) : 0;
  const satDay = sat && daysLeft > 0 ? sat : null;
  const count = satDay ? Math.min(MAX_WEEKS, Math.max(1, Math.ceil(daysLeft / 7))) : NO_DATE_WEEKS;
  const eve = satDay ? dayOf(plus(dateOf(satDay), -1)) : null;
  const { list, missed } = skillOrder(input.known, input.classes);
  const again = list.slice(0, Math.max(missed, Math.min(list.length, 6)));
  let next = 0;
  const take = (n: number): PlanSkill[] => {
    const out: PlanSkill[] = [];
    for (let i = 0; i < n; i++) {
      const from = next < list.length ? list : again;
      if (!from.length) break;
      out.push(next < list.length ? list[next] : again[(next - list.length) % again.length]);
      next++;
    }
    return out;
  };

  // every study day before the SAT, so the last two can be made light
  const studyDates: string[] = [];
  for (let i = 0; i < count * 7; i++) {
    const date = plus(start, i);
    const day = dayOf(date);
    if (satDay && day >= satDay) break;
    if (studyDays.includes(date.getDay()) && day !== eve) studyDates.push(day);
  }
  const light = new Set(satDay ? studyDates.slice(-2) : []);

  const right = new Set(input.known.filter((k) => k.total && k.right! >= k.total).map((k) => k.id));
  const tested = new Set(input.known.filter((k) => k.total).map((k) => k.id));
  /** Straight to a set: known from the level check, or from a class they finished. */
  const noLesson = (id: string) =>
    right.has(id) || (!tested.has(id) && taught(id, input.classes) === "finished");
  const DAILY: PlanWork[] = [
    { type: "daily", minutes: DAILY_MINUTES },
    { type: "challenge", minutes: CHALLENGE_MINUTES },
  ];
  const REVIEW: PlanWork = { type: "review", minutes: REVIEW_MINUTES };
  const setOn = (skill: PlanSkill): PlanWork => ({
    type: "set",
    skill,
    minutes: setMinutes(skill.id),
  });
  // lessons whose set has not come yet, the oldest first
  const toTry: PlanSkill[] = [];
  /** The day's own work, filled up with sets for the lessons of the days before. */
  const filled = (own: PlanWork[]) => {
    const sets = toTry.splice(0, Math.max(0, MOST_NEW - own.length)).map(setOn);
    toTry.push(...own.flatMap((x) => (x.type === "lesson" && x.skill ? [x.skill] : [])));
    return [...DAILY, ...own, ...sets];
  };
  const dayWith = (
    day: string,
    kind: PlanDayKind,
    work: PlanWork[] = [],
    skills: PlanSkill[] = []
  ): PlanDay => ({ day, kind, minutes: work.reduce((n, x) => n + x.minutes, 0), skills, work });

  const weeks: PlanWeek[] = [];
  let review = false;
  for (let w = 0; w < count; w++) {
    const hasExam = w % 2 === 0 && w < count - 1;
    // an exam week gives the exam its own day; the other days share what is left of the week
    const others = Math.max(1, studyDays.length - 1);
    const time = hasExam ? (weekly - EXAM_MINUTES) / others : weekly / studyDays.length;
    const fresh = Math.max(1, Math.min(MOST_NEW, Math.floor(time / SKILL_MINUTES)));
    const days: PlanDay[] = [];
    for (let i = 0; i < 7; i++) {
      const date = plus(start, w * 7 + i);
      const day = dayOf(date);
      if (satDay && day === satDay) days.push(dayWith(day, "sat"));
      else if (satDay && day > satDay) continue;
      else if (!studyDays.includes(date.getDay()) || day === eve) days.push(dayWith(day, "rest"));
      else if (light.has(day)) days.push(dayWith(day, "light", [...DAILY, REVIEW]));
      else if (hasExam && date.getDay() === examDay) {
        days.push(dayWith(day, "exam", [{ type: "exam", minutes: EXAM_MINUTES }]));
        review = true;
      } else if (review) {
        days.push(dayWith(day, "review", filled([REVIEW])));
        review = false;
      } else {
        const secondTime = next >= list.length;
        const skills = take(fresh);
        const own = skills.map(
          (k): PlanWork =>
            secondTime || noLesson(k.id)
              ? setOn(k)
              : { type: "lesson", skill: k, minutes: LESSON_MINUTES }
        );
        days.push(dayWith(day, "practice", filled(own), skills));
      }
    }
    weeks.push({ n: w + 1, days });
  }
  const busy = weeks.flatMap((x) => x.days).filter((d) => d.minutes > 0);
  return {
    weeks,
    satDay,
    studyDays,
    average: five(busy.reduce((sum, d) => sum + d.minutes, 0) / Math.max(1, busy.length)),
    exams: weeks.flatMap((x) => x.days).filter((d) => d.kind === "exam").length,
    covered: Math.min(next, list.length),
    toCover: list.length,
  };
}

/** The weeks a student sees before they pay (founder, 2026-12-22: "it should end at 2 weeks"). */
export const FREE_WEEKS = 2;

/** What the weeks after the free ones hold: how many, their full-length exams and their new skills. */
export function afterFree(plan: StudyPlan) {
  const days = plan.weeks.slice(FREE_WEEKS).flatMap((w) => w.days);
  const seen = new Set(
    plan.weeks.slice(0, FREE_WEEKS).flatMap((w) => w.days.flatMap((d) => d.skills.map((k) => k.id)))
  );
  const fresh = new Set(
    days.flatMap((d) => d.skills.map((k) => k.id)).filter((id) => !seen.has(id))
  );
  return {
    weeks: Math.max(0, plan.weeks.length - FREE_WEEKS),
    exams: days.filter((d) => d.kind === "exam").length,
    skills: fresh.size,
  };
}

/** What a day is called, on the plan and in the calendar. */
export function dayTitle(d: PlanDay): string {
  if (d.kind === "exam") return "Full-length exam";
  if (d.kind === "review") return "Review your exam";
  if (d.kind === "light") return "Light review";
  if (d.kind === "sat") return "Your SAT";
  if (d.kind === "rest") return "Rest";
  return d.skills.map((x) => x.name).join(", ");
}

/** "45 min", "1 h", "2 h 15". */
export function minutesText(m: number): string {
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60}` : `${m / 60} h`;
}

const esc = (text: string) => text.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
const flat = (day: string) => day.replace(/-/g, "");
function clock(day: string, hhmm: string, minutes = 0) {
  const d = dateOf(day);
  d.setHours(Number(hhmm.slice(0, 2)), Number(hhmm.slice(2)) + minutes);
  return `${flat(dayOf(d))}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
}

/** The weeks as a calendar file (iCalendar), which Google Calendar, Apple Calendar and Outlook open. */
export function planIcs(weeks: readonly PlanWeek[], origin: string): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Karman Prep//Study plan//EN"];
  const made = clock(weeks[0].days[0].day, "0000");
  for (const week of weeks)
    for (const d of week.days) {
      if (d.kind === "rest") continue;
      if (d.kind === "sat") {
        lines.push(
          "BEGIN:VEVENT",
          `UID:karman-sat-${d.day}@karmanprep.com`,
          `DTSTAMP:${made}`,
          `DTSTART;VALUE=DATE:${flat(d.day)}`,
          `DTEND;VALUE=DATE:${flat(dayOf(plus(dateOf(d.day), 1)))}`,
          "SUMMARY:Your SAT",
          "END:VEVENT"
        );
        continue;
      }
      const weekend = [0, 6].includes(dateOf(d.day).getDay());
      const at = d.kind === "exam" ? "0900" : weekend ? "1000" : "1700";
      const where =
        d.kind === "exam" ? `${origin}/learn/tests` : `${origin}/dashboard/student?page=library`;
      lines.push(
        "BEGIN:VEVENT",
        `UID:karman-${d.day}-${d.kind}@karmanprep.com`,
        `DTSTAMP:${made}`,
        `DTSTART:${clock(d.day, at)}`,
        `DTEND:${clock(d.day, at, d.minutes)}`,
        `SUMMARY:${esc(`Karman: ${dayTitle(d)}`)}`,
        `DESCRIPTION:${esc(`Week ${week.n} of your SAT plan. Open Karman: ${where}`)}`,
        `URL:${where}`,
        "END:VEVENT"
      );
    }
  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}
