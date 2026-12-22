// Made-up students followed through weeks of the study plan, day by day, so the plan can be read and tested
// before a real student gets it (the design, 2026-12-22). Used by the tests and by
// scripts/study-plan/simulate.ts. Nothing here is a claim about real students: how fast they learn is
// invented, only simple enough to see whether the plan reacts.
import { addDayKey, dayStart } from "@/lib/dates/calendar-days";
import { setMove } from "@/lib/play/mastery";
import type { Level72 } from "@/lib/play/types";
import { SKILLS72, skill72 } from "@/lib/skills/ids72";
import {
  buildDay,
  skillsOfTask,
  sundayOf,
  weekFocus,
  type Aim,
  type Focus,
  type StoredDay,
  type Student,
} from "./engine";
import type { PlanAnswer } from "@/lib/student-profile/evidence";
import { isStrong, skillsNow, type PlanSet } from "./read";

export interface MadeUp {
  name: string;
  about: string;
  /** How likely an easy question of a skill is answered right at the start, 0 to 1. */
  knows: (skillId: string) => number;
  /** Seconds taken, against the usual time. */
  pace?: number;
  /** Share of answers changed from right to wrong. */
  doubts?: number;
  /** How much a lesson or a set teaches. */
  learns?: number;
  /** Skills that hardly move until the skill under them is known. */
  wall?: string;
  /** Share of the plan's tasks done on a day. */
  does?: number;
  size: number;
  studyDays: number[];
  scores: { rw: number; math: number };
  goal: number | null;
  satDate?: string | null;
}

export interface SimDay extends StoredDay {
  focus: Focus | null;
  levels: Record<string, number>;
}

const EVERY = 60;

/** A small seeded generator: the same student always has the same eight weeks. */
function dice(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function simulate(who: MadeUp, start: string, days: number, seed = 7): SimDay[] {
  const random = dice(seed);
  const knows = Object.fromEntries(SKILLS72.map((s) => [s.id, who.knows(s.id)]));
  const levels: Record<string, number> = Object.fromEntries(SKILLS72.map((s) => [s.id, 0]));
  let answers: PlanAnswer[] = [];
  const sets: PlanSet[] = [];
  const history: SimDay[] = [];
  let focus: Focus | null = null;
  const paces = new Map<string, number>();
  const speed = new Map<string, number>();
  const fastest = new Set<string>();

  const teach = (id: string, much: number) => {
    const held = who.wall === id && history.length < days ? 0.05 : 1;
    knows[id] = Math.min(0.97, knows[id] + much * (who.learns ?? 1) * held);
  };
  const ask = (skillId: string, day: string, difficulty: number): PlanAnswer => {
    const right = random() < Math.max(0.05, knows[skillId] - (difficulty - 2) * 0.09);
    const changed = right && random() < (who.doubts ?? 0);
    const seconds = Math.round(
      EVERY * (speed.get(skillId) ?? who.pace ?? 1) * (0.8 + random() * 0.4)
    );
    return { skillId, day, difficulty, ok: right && !changed, seconds, expected: EVERY, changed };
  };
  const answer = (skillId: string, day: string, difficulty: number) => {
    const a = ask(skillId, day, difficulty);
    answers = [a, ...answers];
    return a;
  };
  const set = (id: string, day: string, aim?: Aim) => {
    let difficulty = Math.max(
      1,
      Math.min(7, 2 + levels[id] + (aim === "harder" ? 2 : aim === "easier" ? -2 : 0))
    );
    const eight = Array.from({ length: 8 }, () => {
      const a = answer(id, day, difficulty);
      difficulty = Math.max(1, Math.min(7, difficulty + (a.ok ? 1 : -1)));
      return a;
    });
    const move = setMove(levels[id] as Level72, eight, true, aim);
    levels[id] = move.to;
    sets.push({ skillId: id, day, rose: move.to > move.from });
    teach(id, 0.06);
  };

  // the level check: 22 questions over 22 skills
  SKILLS72.filter((_, i) => i % 3 === 0)
    .slice(0, 22)
    .forEach((s) => answer(s.id, start, 3));

  for (let i = 1; i <= days; i++) {
    const day = addDayKey(start, i);
    const total = who.scores.rw + who.scores.math;
    const student: Student = {
      skills: skillsNow({ levels, answers, sets, fastest }),
      satDate: who.satDate ?? null,
      size: who.size,
      studyDays: who.studyDays,
      strong: {
        "Reading and Writing": isStrong(who.scores.rw, total, who.goal),
        Math: isStrong(who.scores.math, total, who.goal),
      },
    };
    if (focus?.week !== sundayOf(day)) focus = weekFocus(day, student, history);
    const tasks = buildDay({ day, student, history, focus }).map((t) => {
      if (random() >= (who.does ?? 1)) return { ...t, done: false };
      if (t.type === "lesson") teach(t.skillId, 0.12);
      if (t.type === "set") set(t.skillId, day, t.aim);
      if (t.type === "trial") {
        const ids = skillsOfTask(t);
        const asked = Array.from({ length: 16 }, (_, n) => answer(ids[n % ids.length], day, 4));
        const multiplier = Math.max(...ids.map((id) => paces.get(id) ?? 1));
        const held =
          asked.filter((a) => a.ok).length >= 12 &&
          asked.reduce((n, a) => n + a.seconds, 0) <= asked.length * EVERY * multiplier;
        for (const id of ids) {
          if (held && multiplier <= 0.8) fastest.add(id);
          paces.set(id, held ? Math.max(0.8, multiplier - 0.1) : multiplier);
          // timed practice speeds them up
          speed.set(id, (speed.get(id) ?? who.pace ?? 1) * 0.92);
        }
      }
      if (t.type === "review" && skill72(t.skillId)) teach(t.skillId, 0.1);
      return { ...t, done: true };
    });
    // the Daily 10 touches ten skills of its own
    for (let n = 0; n < 10; n++)
      answer(SKILLS72[Math.floor(random() * SKILLS72.length)].id, day, 3);
    history.push({ day, tasks, focus, levels: { ...levels } });
  }
  return history;
}

const every = [0, 1, 2, 3, 4, 5, 6];
const math = (id: string) => id.startsWith("m-");
export const MADE_UP: readonly MadeUp[] = [
  {
    name: "Weak in Math",
    about: "980 total, much weaker in Math, five hours a week",
    knows: (id) => (math(id) ? 0.4 : 0.75),
    size: 2,
    studyDays: [1, 2, 3, 4, 6],
    scores: { rw: 550, math: 430 },
    goal: 1200,
  },
  {
    name: "Rushes",
    about: "knows the work but answers in a third of the usual time",
    knows: () => 0.62,
    pace: 0.3,
    size: 2,
    studyDays: every,
    scores: { rw: 580, math: 570 },
    goal: 1300,
  },
  {
    name: "Slow but right",
    about: "gets most right and takes twice as long",
    knows: () => 0.95,
    pace: 2,
    size: 2,
    studyDays: every,
    scores: { rw: 610, math: 600 },
    goal: 1400,
  },
  {
    name: "Stuck",
    about: "struggling, and one skill hardly moves whatever is done",
    knows: () => 0.4,
    wall: "rw-precise-word-choice",
    size: 3,
    studyDays: every,
    scores: { rw: 450, math: 450 },
    goal: 1100,
  },
  {
    name: "Strong",
    about: "1480, misses only hard questions",
    knows: () => 0.86,
    size: 3,
    studyDays: every,
    scores: { rw: 730, math: 750 },
    goal: 1550,
  },
  {
    name: "Two hours a week",
    about: "three short days a week",
    knows: () => 0.55,
    size: 1,
    studyDays: [1, 3, 6],
    scores: { rw: 520, math: 520 },
    goal: 1200,
  },
  {
    name: "Skips a lot",
    about: "does about a third of the list",
    knows: () => 0.5,
    does: 0.33,
    size: 3,
    studyDays: every,
    scores: { rw: 500, math: 500 },
    goal: 1250,
  },
];

/** One student's weeks as plain text. */
export function story(who: MadeUp, days: readonly SimDay[], weeks: number): string {
  const nameOf = (id: string) => skill72(id)?.name ?? id;
  const out = [`${who.name}: ${who.about}`];
  let week = "";
  let n = 0;
  for (const d of days) {
    if (d.focus && d.focus.week !== week) {
      week = d.focus.week;
      if (++n > weeks) break;
      out.push(`\nWeek ${n}. Focus: ${d.focus.skills.map(nameOf).join("; ")}`);
    }
    const label = dayStart(d.day).toLocaleDateString("en-US", { weekday: "short" });
    const fresh = d.tasks.filter((t) => t.since === d.day);
    out.push(
      `  ${label}: ${
        fresh
          .map(
            (t) =>
              `${t.type}${t.aim ? ` (${t.aim})` : ""} ${skillsOfTask(t).map(nameOf).join(" + ")} [${t.why}]`
          )
          .join(" | ") || "Daily 10 and Challenge only"
      }${d.tasks.length > fresh.length ? ` + ${d.tasks.length - fresh.length} carried` : ""}`
    );
  }
  return out.join("\n");
}
