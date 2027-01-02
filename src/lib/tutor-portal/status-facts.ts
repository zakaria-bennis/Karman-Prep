// What a status says about the student beyond the session itself (founder, 2026-12-22: "it needs to bring up
// their last exam grade, where they are weak, where they're improving, what we're working on, and their
// homework as well"), read from what the student's page already holds. Pure, tested (status-facts.test.ts).
// Nothing here is guessed: with too few answers to say so, a skill is not called improving.
import type { StudentView } from "./types";

export interface StatusFacts {
  exam: {
    total: number;
    change: number | null;
    reading: number;
    math: number;
    /** Taken since the last session, so this status is the first to tell the parents. */
    fresh: boolean;
    /** The skills that cost the most points on it, most first. */
    costly: readonly string[];
  } | null;
  /** Homework finished since the last session, and homework still to do from before this one: skills or exams. */
  done: readonly string[];
  open: readonly string[];
  /** Homework set since this session, or not due yet, by the day it is due: nobody is behind with it. */
  ahead?: readonly { name: string; due: string | null }[];
  /** The last seven days in the portal. */
  week: { answered: number; right: number } | null;
  /** Skills answered clearly better in the last two weeks than in the six before: percent right. */
  improving: readonly { skill: string; from: number; to: number }[];
  /** What is still missed most, the most points first, with the recent count. */
  weak: readonly { skill: string; missed: number; of: number }[];
  /** The habit that costs the most, in a parent's words. */
  habit: string | null;
  /** The SAT they are preparing for (YYYY-MM-DD). */
  sat: string | null;
}

/** Answers a skill needs on each side before the two are compared. */
const ENOUGH = 5;
/** How much better counts as improving: a share of the answers. */
const BETTER = 0.15;
const RECENT_DAYS = 14;
const BEFORE_DAYS = 42;

type Facts = Pick<StudentView, "student" | "exam" | "findings" | "homework" | "last" | "testDate">;

/** Homework's name as a parent reads it: the skill, or the exam. */
export const homeworkName = (title: string) => title.replace(/^Practice: /, "");

export function improvingSkills(student: StudentView["student"]): StatusFacts["improving"] {
  const by = new Map<string, { now: [number, number]; then: [number, number] }>();
  for (const sitting of student.sittings ?? []) {
    const ago = student.days - sitting.day;
    if (ago >= RECENT_DAYS + BEFORE_DAYS) continue;
    for (const a of sitting.asked) {
      const s = by.get(a.skill) ?? { now: [0, 0], then: [0, 0] };
      const side = ago < RECENT_DAYS ? s.now : s.then;
      side[1]++;
      if (a.right) side[0]++;
      by.set(a.skill, s);
    }
  }
  return [...by.entries()]
    .filter(([, s]) => s.now[1] >= ENOUGH && s.then[1] >= ENOUGH)
    .map(([skill, s]) => ({ skill, from: s.then[0] / s.then[1], to: s.now[0] / s.now[1] }))
    .filter((s) => s.to - s.from >= BETTER && s.to >= 0.6)
    .sort((a, b) => b.to - b.from - (a.to - a.from))
    .slice(0, 2)
    .map((s) => ({ skill: s.skill, from: Math.round(s.from * 100), to: Math.round(s.to * 100) }));
}

const HABITS: Readonly<Record<string, string>> = {
  "changes-hurt": "changing answers that were already right",
  guesses: "guessing with time still on the clock",
  "runs-out": "running out of time before the last questions",
  "timed-gap": "missing more questions with the clock running than without it",
  fades: "losing accuracy late in a long section",
  blanks: "leaving questions blank",
  slips: "small slips on skills that are already solid",
  typed: "small slips in typed answers",
  pace: "spending too long on each question",
};

export function statusFacts(
  v: Facts,
  now = Date.now(),
  /** When the session the status is about began (ISO). */
  session: string | null = null
): StatusFacts {
  const began = session ? Date.parse(session) : now;
  const todo = v.homework.filter((h) => h.state !== "done");
  const ahead = todo.filter(
    (h) => (h.state === "open" && h.dueOn) || (h.setAt && Date.parse(h.setAt) > began)
  );
  // with no session on record, the last ten days stand in for "since the last session"
  const since = v.last ? Date.parse(v.last.at) : now - 10 * 86_400_000;
  const week = (v.student.sittings ?? [])
    .filter((x) => x.day >= v.student.days - 6)
    .flatMap((x) => x.asked);
  const improving = improvingSkills(v.student);
  const better = new Set(improving.map((s) => s.skill));
  return {
    exam: v.exam && {
      total: v.exam.total,
      change: v.exam.change,
      reading: v.exam.reading.score,
      math: v.exam.math.score,
      fresh: Date.parse(v.exam.at) >= since,
      costly: v.exam.costly.map((c) => c.name),
    },
    done: v.homework
      .filter((h) => h.state === "done" && h.doneAt && Date.parse(h.doneAt) >= since)
      .map((h) => homeworkName(h.title))
      .slice(0, 3),
    open: todo
      .filter((h) => !ahead.includes(h))
      .map((h) => homeworkName(h.title))
      .slice(0, 3),
    ahead: ahead
      .map((h) => ({ name: homeworkName(h.title), due: h.dueOn }))
      .sort((a, b) => (a.due ?? "9").localeCompare(b.due ?? "9"))
      .slice(0, 3),
    week:
      week.length >= 10
        ? {
            answered: week.length,
            right: Math.round((100 * week.filter((a) => a.right).length) / week.length),
          }
        : null,
    improving,
    weak: (v.findings?.teach ?? [])
      .filter((t) => !better.has(t.name))
      .slice(0, 4)
      .map((t) => ({ skill: t.name, missed: t.missed, of: t.of })),
    habit: HABITS[v.findings?.habit ?? ""] ?? null,
    sat: v.testDate && Date.parse(v.testDate) > now ? v.testDate.slice(0, 10) : null,
  };
}
