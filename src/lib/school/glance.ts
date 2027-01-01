/*
 * One class at a glance: every student by name, standing in groups, and the answer said in one line
 * over them. Pure: the page (classes/[classId]) reads the roster and hands it in; no question and no
 * single practice answer reaches here, only scores, days, levels and what was handed in.
 *
 *   score      moved up, about the same, went down since the first exam (none before two exams)
 *   practice   days with practice, of the last seven
 *   homework   what is out, done or not; the last that was due when nothing is
 *   skills     the eight areas, strong to weak, by the way to Gold on their skills
 */
import { outOf, signed } from "@/components/portal-kit/format";
import { round10 } from "@/app/dashboard/student/_portal/progressData";
import { STRONG_LEVEL } from "@/lib/play/mastery";
import type { Prediction } from "@/lib/portal/predicted";
import type { ClassAssignment } from "./roster";
import { DOMAINS72, type Domain72Levels } from "./skills72";

export type By = "score" | "practice" | "homework" | "skills";

/** Under 30 points is the same score: two exams of one student differ that much by chance. */
const SAME = 30;
/** Strong, coming along or weak, from 0 to 100 of the way to Gold. */
const STRONG = 65;
const WEAK = 35;

export type Strength = "strong" | "coming" | "weak" | "early";
export const STRENGTH: Record<Strength, string> = {
  strong: "Strong",
  coming: "Coming along",
  weak: "Weak",
  early: "Too early to say",
};

export interface Standing {
  id: string;
  name: string;
  /** 0 to 100: the way to Gold, where a skill counts as known; Platinum adds nothing here. */
  share: number;
  strength: Strength;
}
export interface Area extends Standing {
  /** The weakest first. */
  skills: Standing[];
}

export interface GlanceStudent {
  seatId: string;
  name: string;
  /** Predicted score and points since the first exam, in tens; null before two exams. */
  score: { now: number; change: number } | null;
  /** Exams taken so far. */
  taken: number;
  /** Days with practice, of the last seven. */
  days: number;
  /** Each piece of `work` in turn: handed in or not; null when it is not theirs. */
  homework: (boolean | null)[];
}

export interface Glance {
  students: GlanceStudent[];
  /** The class's mean predicted score and its change, the same students at both ends. */
  average: { now: number; change: number } | null;
  areas: Area[];
  /** The homework shown, and when it is due, the soonest first. */
  work: { id: string; title: string; due: string }[];
}

type Stand = { level: number; tried?: boolean };

/** Half of the skills must be started, by the student or across the class, before an area or a skill is
 *  called anything: what nobody has tried yet is not weak. */
function standing(id: string, name: string, skills: readonly (readonly Stand[])[]): Standing {
  const begun = (s: Stand) => s.level > 0 || !!s.tried;
  const all = skills.flat();
  // a skill nobody here has answered yet (a new one in the list, say) is not held against the rest
  const met = skills.filter((stands) => stands.some(begun)).flat();
  const toGold = met.reduce((sum, s) => sum + Math.min(s.level, STRONG_LEVEL), 0);
  const share = met.length ? Math.round((toGold / (met.length * STRONG_LEVEL)) * 100) : 0;
  // tried and not yet Bronze is started: the first metal takes three right in a row, and a student who
  // cannot get there is the one a teacher is looking for
  const early = !all.length || all.filter(begun).length * 2 < all.length;
  return {
    id,
    name,
    share,
    strength: early ? "early" : share >= STRONG ? "strong" : share >= WEAK ? "coming" : "weak",
  };
}

/** The areas of a class, or of one student, each with its skills. */
export function areasOf(students: readonly { domains: readonly Domain72Levels[] }[]): Area[] {
  return DOMAINS72.map((d) => {
    const each = d.skills.map((k) => ({
      k,
      stands: students.map(
        (s): Stand =>
          s.domains.find((x) => x.id === d.id)?.skills.find((x) => x.id === k.id) ?? { level: 0 }
      ),
    }));
    return {
      ...standing(
        d.id,
        d.label,
        each.map((x) => x.stands)
      ),
      skills: each
        .map(({ k, stands }) => standing(k.id, k.name, [stands]))
        .sort((a, b) => a.share - b.share),
    };
  });
}

/** A student's strongest and weakest areas, among those with enough practice to say; null when that is
 *  fewer than two, or all are level. */
export function endsOf(areas: readonly Area[]): { strongest: string; weakest: string } | null {
  const known = areas.filter((a) => a.strength !== "early").sort((a, b) => b.share - a.share);
  const [top, low] = [known[0], known.at(-1)];
  return top && low && top.share > low.share ? { strongest: top.name, weakest: low.name } : null;
}

export function scoreOf(p: Prediction): GlanceStudent["score"] {
  if (p.now === null || p.first === null) return null;
  const now = round10(p.now);
  return { now, change: now - round10(p.first) };
}

export function averageOf(scores: readonly Prediction[]): Glance["average"] {
  const scored = scores.filter((p) => p.now !== null && p.first !== null);
  if (!scored.length) return null;
  const mean = (of: (p: Prediction) => number) =>
    round10(scored.reduce((sum, p) => sum + of(p), 0) / scored.length);
  const now = mean((p) => p.now!);
  return { now, change: now - mean((p) => p.first!) };
}

/** The homework the page speaks of: all that is out, the soonest due first. When nothing is, the last that was
 *  due; work sent to a few only when there is no other. */
export function homeworkShown<
  T extends Pick<ClassAssignment, "due_on" | "student_user_ids" | "of">,
>(assignments: readonly T[], today: string): T[] {
  const given = assignments
    .filter((a) => a.of > 0)
    .sort((a, b) => a.due_on.localeCompare(b.due_on));
  const out = given.filter((a) => a.due_on >= today);
  if (out.length) return out;
  const last = given.filter((a) => !a.student_user_ids).at(-1) ?? given.at(-1);
  return last ? [last] : [];
}

/** How many of the pieces shown are a student's, and how many of those they have done. */
export const handedIn = (x: Pick<GlanceStudent, "homework">): { done: number; of: number } => ({
  done: x.homework.filter((d) => d).length,
  of: x.homework.filter((d) => d !== null).length,
});

export const daysIn = (n: number): string => (n === 0 ? "None" : n === 1 ? "1 day" : `${n} days`);
/** What stands in the place of a score that is not there yet. */
export const examsTaken = (taken: number): string => (taken ? "1 of 2 exams" : "No exam");

/** "13 of 24 students", "All 24 students", "Both students", "1 student". */
const people = (part: number, n: number): string =>
  part < n
    ? `${outOf(part, n)} students`
    : n === 1
      ? "1 student"
      : n === 2
        ? "Both students"
        : `All ${n} students`;

const capital = (words: string): string => words[0].toUpperCase() + words.slice(1);
/** "3 of 8 areas", "all 8 areas". */
const areas = (part: number, n: number): string =>
  part < n ? `${outOf(part, n)} areas` : `all ${n} areas`;

/** The answer in one line, and one line under it. Never a zero for a headline: what has not happened
 *  yet is said in words, and nothing is called good that is not. */
export function said(of: Glance, by: By): { head: string; line: string } {
  const n = of.students.length;
  if (by === "score") {
    if (!of.average) return { head: "No scores yet", line: "A predicted score takes 2 exams." };
    const changes = of.students.flatMap((x) => (x.score ? [x.score.change] : []));
    const up = changes.filter((c) => c >= SAME).length;
    const down = changes.filter((c) => c <= -SAME).length;
    const { now, change } = of.average;
    return {
      head: up
        ? `${people(up, changes.length)} moved up`
        : down
          ? "No one has moved up yet"
          : "Scores are holding steady",
      line: `${changes.length > 1 ? "Average predicted score" : "Predicted score"} ${now}, ${
        change ? `${signed(change)} since` : "the same as at"
      } the first exam.`,
    };
  }
  if (by === "practice") {
    const went = of.students.filter((x) => x.days > 0).length;
    return went
      ? { head: `${people(went, n)} practiced`, line: "In the last 7 days." }
      : { head: "No practice this week", line: "No one practiced in the last 7 days." };
  }
  if (by === "homework") {
    if (!of.work.length)
      return { head: "No homework yet", line: "What you assign shows here with who has done it." };
    const theirs = of.students.map(handedIn).filter((x) => x.of > 0);
    const done = theirs.filter((x) => x.done === x.of).length;
    const one = of.work.length === 1;
    const all = one ? "the homework" : "all the homework";
    return {
      head: done
        ? `${people(done, theirs.length)} did ${all}`
        : `No one has done ${theirs.some((x) => x.done) ? all : "the homework"} yet`,
      line: one
        ? `${of.work[0].title}, ${of.work[0].due}.`
        : `${of.work.length} assignments are out now.`,
    };
  }
  const count = (s: Strength) => of.areas.filter((a) => a.strength === s).length;
  const all = of.areas.length;
  return {
    head:
      count("early") === all
        ? "Skills are just starting"
        : count("strong")
          ? `Strong in ${areas(count("strong"), all)}`
          : count("coming")
            ? capital(`${areas(count("coming"), all)} are coming along`)
            : "No strong area yet",
    line: "Press an area to see its skills.",
  };
}

export interface Piece {
  /** A student's seat, or an area. */
  id: string;
  name: string;
  /** The number beside the name. */
  says?: string;
}
export interface Group {
  name: string;
  pieces: Piece[];
}

/** The same names in the groups of one question; a group without anyone is left out. */
export function groupsOf(of: Glance, by: By): Group[] {
  const cut = (
    names: readonly string[],
    where: (x: GlanceStudent) => number,
    says: (x: GlanceStudent) => string | undefined,
    /** The first of a group first. */
    rank: (x: GlanceStudent) => number
  ): Group[] =>
    names.map((name, i) => ({
      name,
      pieces: of.students
        .filter((x) => where(x) === i)
        .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
        .map((x) => ({ id: x.seatId, name: x.name, says: says(x) })),
    }));
  const groups = {
    score: () =>
      cut(
        ["Moved up", "About the same", "Went down", "No score yet"],
        ({ score }) => (!score ? 3 : score.change >= SAME ? 0 : score.change > -SAME ? 1 : 2),
        ({ score, taken }) => (score ? signed(score.change) : examsTaken(taken)),
        // the most to say first: the largest rise, and among those who fell the largest fall
        ({ score, taken }) =>
          !score ? -taken : score.change <= -SAME ? score.change : -score.change
      ),
    practice: () =>
      cut(
        ["4 days or more", "1 to 3 days", "Not this week"],
        (x) => (x.days >= 4 ? 0 : x.days ? 1 : 2),
        (x) => (x.days ? daysIn(x.days) : undefined),
        (x) => -x.days
      ),
    homework: () =>
      cut(
        ["Done", "Some done", "Not done"],
        (x) => {
          const { done, of } = handedIn(x);
          return !of ? -1 : done === of ? 0 : done ? 1 : 2;
        },
        (x) => {
          const { done, of } = handedIn(x);
          return done && done < of ? outOf(done, of) : undefined;
        },
        (x) => -handedIn(x).done
      ),
    skills: () =>
      (["strong", "coming", "weak", "early"] as const).map((s) => ({
        name: STRENGTH[s],
        pieces: of.areas
          .filter((a) => a.strength === s)
          .sort((a, b) => (s === "early" ? 0 : b.share - a.share))
          .map(({ id, name }) => ({ id, name })),
      })),
  }[by]();
  return groups.filter((g) => g.pieces.length > 0);
}
