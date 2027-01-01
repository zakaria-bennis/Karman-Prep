// Homework's data: a Cohort or Private student's work. A signed-in student's comes from the server
// (src/lib/portal/homework.ts) through `realWeek`; the design page's is made up by `weekOf`.
// What is his (founder, 2026-11-16):
//   - Homework opens on the day: what matters at the left, the day's work at the right. The days
//     ahead are stepped to, and a button shows the whole week.
//   - Only four things are assigned: skill sets, strategy quizzes, flashcards and time trials. The
//     Daily 10 and challenge questions are not homework.
//   - Work is Reading and Writing (fuchsia), Math (blue) or Mixed (green). No key explains it.
//   - A piece of work says its name and how much there is ("8 questions"), not what sort it is: a
//     small picture says that.
//   - The week's full-length exam is a banner of its own with a Start exam button. It can be
//     started on any day but the day of a class or session (founder, 2026-12-19); on such a day a
//     clock counts down to the day it opens.
//   - Pacing is not homework. Strategy quizzes are: five questions at most, under a compass.
//   - Every piece has a Start button. Today's Daily 10, if not yet done, leads the day as a card of
//     its own (it is not assigned homework, but it is started from here).
//   - Only work still to do is listed; done work is behind a Completed button. Missed work is marked
//     with a sign, not a word; after a week it is closed.
// What is mine: the names of the work, how much there is, and the class days and time.
import { addDays, daysBetween } from "@/lib/dates/calendar-days";
import type { RealHomework } from "@/lib/portal/homework";
import { JOIN_EARLY_MINUTES } from "@/lib/student/calendar";
import type { HomeworkOpens } from "@/lib/student/homework-model";

export const KINDS = { rw: "Reading and Writing", math: "Math", mixed: "Mixed" } as const;
export type Kind = keyof typeof KINDS;
export const SORTS = {
  skill: "Skill set",
  strategy: "Strategy quiz",
  cards: "Flashcards",
  trial: "Time trial",
  lesson: "Lesson",
  review: "Review",
} as const;
export type Sort = keyof typeof SORTS;

/** Work still to come that has nowhere to go yet (the tutor opens it later): past its day it is not missed. */
export const notOpenYet = (w: Work) =>
  !w.review && !w.mistakes && !w.classWork && !w.opens && !w.href && !w.task;

export type Work = {
  id: string;
  kind: Kind;
  sort: Sort;
  name: string;
  /** How much there is: "8 questions". */
  much: string;
  state: "todo" | "done" | "missing" | "closed";
  /** A real piece: where Start (or Review, once done) opens it. */
  href?: string | null;
  /** A teacher's work shown on Today although it is due another day (or was): what is waiting is seen
   *  without stepping to its day. The week lays it on its own day alone. */
  waits?: boolean;
  /** The school class it was given in. */
  className?: string;
  /** A curated review set the tutor sent (review_sets): Start opens it here, not by a link. */
  review?: string;
  /** A mistake set the tutor gave as homework (lib/play/mistake-homework.ts): Start opens it here. `finishes`:
   *  half done, and it can be finished though the plan's questions have run out since. */
  mistakes?: { id: string; finishes?: true };
  /** Work the whole class shares, by the assignment's id, with its skill when it is on one. */
  classWork?: { id: string; skillId?: string };
  /** A Domain quiz, or a section's time trial, set as homework. */
  opens?: HomeworkOpens;
  /** A task of the study plan: what Start opens. Locked, it waits behind the free trial. */
  task?: {
    type: "lesson" | "set" | "trial" | "review" | "cards";
    /** The skill; for cards, the pack (src/lib/vocabulary/packs.ts); "mistakes" for all of them. */
    skillId: string;
    /** Where a set starts, against the skill's level. */
    aim?: "easier" | "harder";
    /** A time trial's skills, one to three. */
    skills?: string[];
    id: string;
    locked: boolean;
    /** Half done, and it can be finished though the plan's questions have run out since. */
    finishes?: true;
  };
};
/** One live class or session of a day. */
type Lesson = Pick<
  HomeworkDay,
  "class" | "classAt" | "classEnds" | "classJoin" | "session" | "workshop"
>;
export type HomeworkDay = {
  date: Date;
  /** Days from today: 0 today, less than 0 past. */
  from: number;
  /** A live class that day, by its time. */
  class?: string;
  /** A real class: when it begins (the made-up ones begin at CLASS.hour). */
  classAt?: number;
  classEnds?: number;
  /** A real class's meeting link (Zoom), when it has one. */
  classJoin?: string | null;
  /** It is a session one to one, not a class: how long it is, in minutes. */
  session?: number;
  /** It is a workshop they signed up for. */
  workshop?: true;
  /** What else is held that day, after it. */
  later?: Lesson[];
  work: Work[];
};

/** Every class and session of a day, in order. */
export const lessonsOf = (day: HomeworkDay): HomeworkDay[] =>
  // what each one is comes from itself, never from the first one of its day
  day.class
    ? [
        day,
        ...(day.later ?? []).map((l) => ({
          ...day,
          ...l,
          session: l.session,
          workshop: l.workshop,
        })),
      ]
    : [];

export const lessonWord = (l: Pick<HomeworkDay, "session" | "workshop">) =>
  l.workshop ? "Workshop" : l.session ? "Session" : "Class";
/** "Class at 7:00 PM", "Session at 4:00 PM", "Workshop at 5:00 PM": a line for each. */
export const lessonLines = (day: HomeworkDay) =>
  lessonsOf(day).map((l) => `${lessonWord(l)} at ${l.class}`);
/** How many minutes before it begins its door opens: a workshop's with its Join in the Library (student/calendar.ts). */
export const doorEarly = (l: Pick<HomeworkDay, "workshop">) =>
  l.workshop ? JOIN_EARLY_MINUTES : CLASS.early;

/** When a class or session begins and ends. Its real end: every class counted as 90 minutes, and an hour's class said
 *  "Join now" half an hour after it was over (found 2027-01-01). */
export const beginsAt = (l: HomeworkDay) =>
  l.classAt ?? new Date(l.date).setHours(CLASS.hour, 0, 0, 0);
export const endsAt = (l: HomeworkDay) =>
  l.classEnds ?? beginsAt(l) + (l.session ?? CLASS.minutes) * 60_000;
/** A class can run over, so its way back in stays a little. A session's is on Schedule, which knows when its tutor
 *  ended it. */
export const doorShuts = (l: HomeworkDay) =>
  endsAt(l) + (l.session || l.workshop ? 0 : CLASS.late * 60_000);

/** Its day, as the next one is named: "Friday" alone, a week away, was read as today's on a Friday. */
export const lessonDay = ({ from, date }: Pick<HomeworkDay, "from" | "date">) =>
  from === 0
    ? "Today"
    : from < 7
      ? date.toLocaleDateString("en-US", { weekday: "long" })
      : date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });

/** The next class or session from now whose door has not shut. */
export const nextLesson = (days: readonly HomeworkDay[], now: number) =>
  days.flatMap(lessonsOf).find((l) => doorShuts(l) > now);

/** How many pieces a week's days gone by left missed, of those that could be opened (the design page's always could). */
export const missedOf = (days: readonly HomeworkDay[], real: boolean) =>
  days
    .filter((d) => d.from < 0)
    .flatMap((d) => d.work)
    .filter((w) => w.state === "missing" && !w.waits && !(real && notOpenYet(w))).length;

/** "Jan 8". */
export const shortDate = (day: HomeworkDay) =>
  day.date.toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** How much of the work is done. */
export const tally = (work: readonly Work[]) => ({
  all: work.length,
  done: work.filter((w) => w.state === "done").length,
});

/** "Today", "Tomorrow", "Friday". */
export const dayName = ({ from, date }: Pick<HomeworkDay, "from" | "date">) =>
  from === 0
    ? "Today"
    : from === 1
      ? "Tomorrow"
      : from === -1
        ? "Yesterday"
        : date.toLocaleDateString("en-US", { weekday: "long" });

/** The same "random" number every time for the same place. */
const noise = (a: number, b: number) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const RW = [
  "Supporting details",
  "Words in context",
  "Unnecessary punctuation",
  "Transitions",
  "Quantitative evidence: supporting a claim",
  "Central ideas",
  "Verb agreement",
];
const MATH = [
  "Slope and rate of change",
  "Percentages",
  "Quadratic graphs",
  "Unit conversion",
  "Number of solutions: linear",
  "Radicals, exponents, and rational expressions",
  "Circle equations",
];

/** The live class: when it begins, how long it runs (mine), how early its door opens and how long past its end it stays open: the
 *  countdown ends five minutes before the class, at 6:55 for a class at 7 (founder, 2026-11-16). */
export const CLASS = { hour: 19, minutes: 90, early: 5, late: 15 };

/** One week's days, Sunday to Saturday. `week` 0 is this week (the one holding `today`, from
 *  midnight), -1 the one before. */
export function weekOf(week: number, today: Date): HomeworkDay[] {
  const sunday = addDays(today, week * 7 - today.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(sunday, i);
    const from = daysBetween(today, date);
    const seed = week * 7 + i + 100;
    const drafts: Omit<Work, "id" | "state">[] = [];
    if (i !== 6) {
      drafts.push({
        kind: "rw",
        sort: "skill",
        name: RW[Math.floor(noise(seed, 1) * RW.length)],
        much: "8 questions",
      });
      drafts.push({
        kind: "math",
        sort: "skill",
        name: MATH[Math.floor(noise(seed, 2) * MATH.length)],
        much: "8 questions",
      });
      if (noise(seed, 3) < 0.5)
        drafts.push(
          noise(seed, 4) < 0.5
            ? { kind: "math", sort: "cards", name: "Formulas", much: "12 cards" }
            : { kind: "rw", sort: "cards", name: "Grammar rules", much: "12 cards" }
        );
      if (i === 2)
        drafts.push({ kind: "math", sort: "trial", name: "Algebra", much: "5 questions" });
      if (i === 4) drafts.push({ kind: "rw", sort: "trial", name: "Reading", much: "5 questions" });
      if (i === 0 || i === 3)
        drafts.push({
          kind: "mixed",
          sort: "strategy",
          name: i === 0 ? "Process of elimination" : "Plugging in numbers",
          much: "5 questions",
        });
    }
    return {
      date,
      from,
      class: i === 2 || i === 4 ? "7:00 PM" : undefined,
      work: drafts.map((draft, n) => {
        const missed = noise(seed, 10 + n) < 0.16;
        const state: Work["state"] =
          from > 0
            ? "todo"
            : from === 0
              ? n === 0
                ? "done"
                : "todo"
              : !missed
                ? "done"
                : from >= -7
                  ? "missing"
                  : "closed";
        return { ...draft, id: `${week}-${i}-${n}`, state };
      }),
    };
  });
}

/** The design page's study plan: two or three pieces a day, a lesson among them, a pack of flashcards
 *  every other day, and no classes. */
export const planWeekOf = (week: number, today: Date): HomeworkDay[] =>
  weekOf(week, today).map((d) => ({
    ...d,
    class: undefined,
    work: d.work
      .filter((w) => w.sort !== "cards")
      .slice(0, 3)
      .map((w, n) => ({
        ...w,
        ...(n === 0 ? { sort: "lesson" as const, much: "Lesson" } : {}),
        ...(w.sort === "trial"
          ? {
              much: "Time trial",
              task: {
                type: "trial" as const,
                skillId: "m-solving-systems",
                skills: ["m-solving-systems", "m-linear-functions", "m-linear-inequalities"],
                id: w.id,
                locked: false,
              },
            }
          : {}),
        ...(n === 1 ? { much: "8 questions" } : {}),
        ...(n === 1 && d.from % 2 === 0
          ? {
              kind: "rw" as const,
              sort: "cards" as const,
              name: "Transitions",
              much: "20 flashcards",
              task: { type: "cards" as const, skillId: "transitions-1", id: w.id, locked: false },
            }
          : {}),
        state: d.from === 0 ? ("todo" as const) : w.state,
      })),
  }));

/** The cohort is in its third week of nine. */
export const WEEK_NOW = 3;
export const WEEKS = 9;

/** The week of a signed-in student with nothing set. */
export const emptyWeek = (done: { dailyDone: boolean; challengeDone: boolean }): RealHomework => ({
  work: [],
  classes: [],
  dailyDone: done.dailyDone,
  challengeDone: done.challengeDone,
  weekNow: 1,
  weeks: null,
  examOpensOn: null,
});

/** "4:00 PM", on the student's own clock. */
const clock = (at: Date) => at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** A class's own time, which is Central, says so on a clock that reads something else: "7:00 PM" stood beside a count
 *  that ran to 8:00 PM in New York (found 2027-01-01). */
function classTime(time: string, at: number): string {
  const here = clock(new Date(at));
  return here === time ? time : `${time} CT`;
}

/** A real student's week, Sunday to Saturday, from the work and classes the server read. */
export function realWeek(
  week: number,
  real: {
    work: readonly (Work & { from: number })[];
    classes: readonly {
      from: number;
      time: string;
      at: number;
      joinUrl?: string | null;
      minutes?: number;
      ends?: number;
    }[];
  },
  /** Today, from midnight (useToday). */
  today: Date,
  signedUp: readonly {
    start: string;
    end: string;
    saved: boolean | null;
    joinUrl: string | null;
  }[] = []
): HomeworkDay[] {
  const sunday = addDays(today, week * 7 - today.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(sunday, i);
    const from = daysBetween(today, date);
    // a session one to one is on the student's own clock, as on Schedule; a class keeps to Central, as it is run
    // every one of the day: with the first alone, a second session had no way in from Home
    const classes = real.classes
      .filter((c) => (c.minutes ? daysBetween(today, new Date(c.at)) === from : c.from === from))
      .map(
        (c): Lesson => ({
          class: c.minutes ? clock(new Date(c.at)) : classTime(c.time, c.at),
          classAt: c.at,
          classEnds: c.ends,
          classJoin: c.joinUrl ?? null,
          session: c.minutes,
        })
      );
    const workshops = signedUp
      .filter((w) => w.saved && daysBetween(today, new Date(w.start)) === from)
      .map(
        (w): Lesson => ({
          class: clock(new Date(w.start)),
          classAt: Date.parse(w.start),
          classEnds: Date.parse(w.end),
          classJoin: w.joinUrl,
          workshop: true,
        })
      );
    const [first, ...later] = [...classes, ...workshops].sort((a, b) => a.classAt! - b.classAt!);
    return {
      date,
      from,
      ...first,
      ...(later.length ? { later } : {}),
      work: real.work.filter((w) => w.from === from).map(({ from: _from, ...w }) => w),
    };
  });
}
