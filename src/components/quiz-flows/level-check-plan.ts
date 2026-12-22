// The study plan the level check ends in (founder, 2026-12-21: "truly a real study plan": it starts
// from the level check, covers all 72 skills, schedules full-length exams, and bends to the days
// the student can study). Pure: what is known about the student goes in, a day-by-day plan and a
// calendar file come out. The same function serves the portal later: `known` then carries each
// skill's level from everything the student has done, not only the level check.
//   - It starts tomorrow and runs to the SAT (16 weeks at most); with no SAT date it is 8 weeks.
//   - The hours a week they gave are shared over the days they study; they choose those days.
//   - Skills come in this order: the ones just missed (the most missed first), then the ones never
//     tested, then the ones answered right. A skill already Proficient is left out. About half an
//     hour goes to a skill, so a longer day holds more of them. When every skill has had its turn,
//     the missed ones come round again.
//   - A full-length exam (2 hours 15 minutes) is on Saturday, or their last study day, in week 1 and
//     every second week after; the next study day reviews it. The last week has no exam.
//   - The two study days before the SAT are light review, and the day before it is rest.
// Times are the student's own clock ("floating" in the calendar file), so no time zone is guessed.
import { SKILLS72 } from "@/lib/skills/ids72";

export interface PlanSkill {
  id: string;
  name: string;
}
export type PlanDayKind = "practice" | "exam" | "review" | "light" | "rest" | "sat";
export interface PlanDay {
  /** Local day, YYYY-MM-DD. */
  day: string;
  kind: PlanDayKind;
  minutes: number;
  skills: PlanSkill[];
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
  /** Minutes of an ordinary study day. */
  minutes: number;
  /** Minutes of a study day on average, exam days counted. */
  average: number;
  exams: number;
  /** How many of the 72 skills the plan reaches, and how many it had to reach. */
  covered: number;
  toCover: number;
}
/** What is known about one skill: how the level check went on it, and its level (0 to 3) if any. */
export interface KnownSkill {
  id: string;
  right?: number;
  total?: number;
  level?: number;
}

export const EXAM_MINUTES = 135;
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

/** The 72 skills in the order the plan takes them, without the ones already Proficient. */
export function skillOrder(known: readonly KnownSkill[]): { list: PlanSkill[]; missed: number } {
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
    const math = ids.filter((x) => x.section === "Math");
    const out: typeof open = [];
    for (let i = 0; i < Math.max(rw.length, math.length); i++) {
      if (rw[i]) out.push(rw[i]);
      if (math[i]) out.push(math[i]);
    }
    return out;
  };
  const missed = open
    .filter((x) => rank(x.id) === 0)
    .sort((a, b) => missedOf(b.id) - missedOf(a.id));
  const list = [
    ...missed,
    ...turns(open.filter((x) => rank(x.id) === 1)),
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
  /** The weekdays they chose to study, 0 (Sunday) to 6; the default follows their hours. */
  studyDays?: readonly number[];
}): StudyPlan {
  const weekly = weeklyMinutes(input.hours);
  const chosen = [...new Set(input.studyDays ?? defaultStudyDays(input.hours))]
    .filter((d) => d >= 0 && d <= 6)
    .sort((a, b) => a - b);
  const studyDays = chosen.length ? chosen : defaultStudyDays(input.hours);
  const minutes = Math.max(20, Math.min(150, five(weekly / studyDays.length)));
  const examDay = studyDays.includes(6) ? 6 : studyDays[studyDays.length - 1];
  const start = plus(input.today, 1);
  const sat = input.satDate && /^\d{4}-\d{2}-\d{2}$/.test(input.satDate) ? input.satDate : null;
  const daysLeft = sat ? Math.round((dateOf(sat).getTime() - start.getTime()) / 86_400_000) : 0;
  const satDay = sat && daysLeft > 0 ? sat : null;
  const count = satDay ? Math.min(MAX_WEEKS, Math.max(1, Math.ceil(daysLeft / 7))) : NO_DATE_WEEKS;
  const eve = satDay ? dayOf(plus(dateOf(satDay), -1)) : null;
  const { list, missed } = skillOrder(input.known);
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

  const weeks: PlanWeek[] = [];
  let review = false;
  for (let w = 0; w < count; w++) {
    const hasExam = w % 2 === 0 && w < count - 1;
    // an exam week gives the exam its own day; the other days share what is left of the week
    const others = Math.max(1, studyDays.length - 1);
    const dayMinutes = hasExam
      ? Math.max(20, Math.min(150, five(Math.max(0, weekly - EXAM_MINUTES) / others)))
      : minutes;
    const days: PlanDay[] = [];
    for (let i = 0; i < 7; i++) {
      const date = plus(start, w * 7 + i);
      const day = dayOf(date);
      const rest: PlanDay = { day, kind: "rest", minutes: 0, skills: [] };
      if (satDay && day === satDay) days.push({ ...rest, kind: "sat" });
      else if (satDay && day > satDay) continue;
      else if (!studyDays.includes(date.getDay()) || day === eve) days.push(rest);
      else if (light.has(day)) days.push({ day, kind: "light", minutes: 30, skills: [] });
      else if (hasExam && date.getDay() === examDay) {
        days.push({ day, kind: "exam", minutes: EXAM_MINUTES, skills: [] });
        review = true;
      } else if (review) {
        days.push({ day, kind: "review", minutes: Math.min(dayMinutes, 45), skills: [] });
        review = false;
      } else {
        const n = Math.max(1, Math.min(3, Math.floor(dayMinutes / SKILL_MINUTES)));
        days.push({ day, kind: "practice", minutes: dayMinutes, skills: take(n) });
      }
    }
    weeks.push({ n: w + 1, days });
  }
  const busy = weeks.flatMap((x) => x.days).filter((d) => d.minutes > 0);
  return {
    weeks,
    satDay,
    studyDays,
    minutes,
    average: busy.length
      ? five(busy.reduce((sum, d) => sum + d.minutes, 0) / busy.length)
      : minutes,
    exams: weeks.flatMap((x) => x.days).filter((d) => d.kind === "exam").length,
    covered: Math.min(next, list.length),
    toCover: list.length,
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

/** The plan as a calendar file (iCalendar), which Google Calendar, Apple Calendar and Outlook open. */
export function planIcs(plan: StudyPlan, origin: string): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Karman Prep//Study plan//EN"];
  const made = clock(plan.weeks[0].days[0].day, "0000");
  for (const week of plan.weeks)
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
