// The study plan the level check ends in (founder, 2026-12-21: "the study plan is truly custom to
// them", and it can go into their calendar). Pure: the skills they missed, the day of their SAT and
// the hours a week they said they have go in; a week-by-week plan and a calendar file come out.
//   - It starts tomorrow and runs to the SAT (16 weeks at most); with no SAT date it is 8 weeks.
//   - The hours they gave set how many sessions a week and how long each is.
//   - Each week takes two of their missed skills, the costliest first; once every one has had a week
//     they come round again on harder questions.
//   - Every second week has a full-length exam on its Saturday morning; the last week has none.
// Times are the student's own clock ("floating" in the calendar file), so no time zone is guessed.

export interface PlanSkill {
  id: string;
  name: string;
}
export interface PlanSession {
  /** Local day, YYYY-MM-DD. */
  day: string;
  /** Local start, HHMM. */
  at: string;
  minutes: number;
  kind: "practice" | "exam";
  title: string;
}
export interface PlanWeek {
  n: number;
  /** Local day the week starts, YYYY-MM-DD. */
  start: string;
  focus: string[];
  /** The skills are on their second time round. */
  again: boolean;
  exam: boolean;
  /** Seven days from `start`: nothing, a practice session or the exam. */
  days: ("" | "practice" | "exam")[];
  sessions: PlanSession[];
}
export interface StudyPlan {
  weeks: PlanWeek[];
  /** Their SAT, when they gave a date that is still ahead. */
  satDay: string | null;
  perWeek: number;
  minutes: number;
  sessions: number;
  exams: number;
}

/** Sessions a week and minutes each, from the hours picked in the plan questions (2, 5, 8 or 12). */
export function shapeFor(hours: number | null): { perWeek: number; minutes: number } {
  if (hours === null || !Number.isFinite(hours)) return { perWeek: 4, minutes: 60 };
  if (hours <= 3) return { perWeek: 3, minutes: 45 };
  if (hours <= 6) return { perWeek: 4, minutes: 60 };
  if (hours <= 10) return { perWeek: 5, minutes: 75 };
  return { perWeek: 6, minutes: 90 };
}

const EXAM_MINUTES = 135;
const MAX_WEEKS = 16;
const NO_DATE_WEEKS = 8;
const pad = (n: number) => String(n).padStart(2, "0");
export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dateOf = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const plus = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);

export function buildPlan(input: {
  /** The skills they missed, the costliest first. */
  skills: readonly PlanSkill[];
  today: Date;
  /** YYYY-MM-DD, or null when they gave none. */
  satDate: string | null;
  hours: number | null;
}): StudyPlan {
  const { perWeek, minutes } = shapeFor(input.hours);
  const start = plus(input.today, 1);
  const sat = input.satDate && /^\d{4}-\d{2}-\d{2}$/.test(input.satDate) ? input.satDate : null;
  const daysLeft = sat ? Math.round((dateOf(sat).getTime() - start.getTime()) / 86_400_000) : 0;
  const satDay = sat && daysLeft > 0 ? sat : null;
  const count = satDay ? Math.min(MAX_WEEKS, Math.max(1, Math.ceil(daysLeft / 7))) : NO_DATE_WEEKS;
  const skills = input.skills.length ? input.skills : [{ id: "mixed", name: "Mixed practice" }];
  const weeks: PlanWeek[] = [];
  for (let w = 0; w < count; w++) {
    const first = plus(start, w * 7);
    const a = skills[(w * 2) % skills.length];
    const b = skills[(w * 2 + 1) % skills.length];
    const focus = a.id === b.id ? [a.name] : [a.name, b.name];
    const again = w * 2 >= skills.length;
    const exam = w % 2 === 1 && w < count - 1;
    const days: PlanWeek["days"] = ["", "", "", "", "", "", ""];
    const sessions: PlanSession[] = [];
    if (exam) {
      const i = [0, 1, 2, 3, 4, 5, 6].find((k) => plus(first, k).getDay() === 6) ?? 6;
      days[i] = "exam";
    }
    for (let k = 0; k < perWeek; k++) {
      let i = Math.round((k * 7) / perWeek);
      while (i < 7 && days[i] !== "") i++;
      if (i < 7) days[i] = "practice";
    }
    days.forEach((kind, i) => {
      const date = plus(first, i);
      const day = dayOf(date);
      if (!kind) return;
      // nothing is planned on the SAT's own day or after it
      if (satDay && day >= satDay) {
        days[i] = "";
        return;
      }
      const weekend = date.getDay() === 0 || date.getDay() === 6;
      sessions.push(
        kind === "exam"
          ? { day, at: "0900", minutes: EXAM_MINUTES, kind, title: "Full-length practice exam" }
          : {
              day,
              at: weekend ? "1000" : "1700",
              minutes,
              kind,
              title: focus[sessions.filter((x) => x.kind === "practice").length % focus.length],
            }
      );
    });
    weeks.push({ n: w + 1, start: dayOf(first), focus, again, exam, days, sessions });
  }
  const all = weeks.flatMap((w) => w.sessions);
  return {
    weeks,
    satDay,
    perWeek,
    minutes,
    sessions: all.filter((x) => x.kind === "practice").length,
    exams: all.filter((x) => x.kind === "exam").length,
  };
}

const esc = (text: string) => text.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
const stamp = (day: string, hhmm: string) => `${day.replace(/-/g, "")}T${hhmm}00`;
function endOf(day: string, hhmm: string, minutes: number) {
  const d = dateOf(day);
  d.setHours(Number(hhmm.slice(0, 2)), Number(hhmm.slice(2)) + minutes);
  return `${dayOf(d).replace(/-/g, "")}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
}

/** The plan as a calendar file (iCalendar), which Google Calendar, Apple Calendar and Outlook open. */
export function planIcs(plan: StudyPlan, origin: string): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Karman Prep//Study plan//EN"];
  plan.weeks.forEach((week) =>
    week.sessions.forEach((x, i) => {
      const where =
        x.kind === "exam" ? `${origin}/learn/tests` : `${origin}/dashboard/student?page=library`;
      lines.push(
        "BEGIN:VEVENT",
        `UID:karman-${x.day}-${i}-${x.kind}@karmanprep.com`,
        `DTSTAMP:${stamp(plan.weeks[0].start, "0000")}`,
        `DTSTART:${stamp(x.day, x.at)}`,
        `DTEND:${endOf(x.day, x.at, x.minutes)}`,
        `SUMMARY:${esc(`Karman: ${x.title}`)}`,
        `DESCRIPTION:${esc(`Week ${week.n} of your SAT plan. Open Karman: ${where}`)}`,
        `URL:${where}`,
        "END:VEVENT"
      );
    })
  );
  if (plan.satDay) {
    const next = dayOf(plus(dateOf(plan.satDay), 1)).replace(/-/g, "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:karman-sat-${plan.satDay}@karmanprep.com`,
      `DTSTAMP:${stamp(plan.weeks[0].start, "0000")}`,
      `DTSTART;VALUE=DATE:${plan.satDay.replace(/-/g, "")}`,
      `DTEND;VALUE=DATE:${next}`,
      "SUMMARY:Your SAT",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}
