// The study plan (founder, 2026-12-22; the design is docs/superpowers/specs/2026-12-22-study-plan-algorithm-
// design.md). Pure: what is known about the student goes in, a week's focus or a day's tasks come out;
// store.ts reads and keeps them.
//   The day    the one Daily 10, the Challenge and one to three new tasks: five things at most. How many
//              follows the hours they gave, then what they really finish. Work not done carries over for
//              three days, to eight things in all. After three days away the list starts afresh. The Daily 10
//              and the exams never drop: the Pro guarantee counts them (PRO_GUARANTEE in offer.ts), so for a
//              student working toward it the exams are paced to reach its count (examForGoal).
//   What       each skill's reading (read.ts) says what mends it: a lesson, a set (easier or harder), a time
//              trial, a review. Every other day one task is a pack of flashcards.
//   Which      the most points to gain first, the week's focus skills before the rest, up to 70% in the
//              section with more to gain, and never the same skill two days running, so skills are mixed.
//   The week   the first seven days are the ones the level check laid out (`opening`), the same as on its
//              result page. After that three or four focus skills are picked for each week, from Sunday.
//   Stuck      a lesson and two sets with no level gained. A struggling student goes back to the skill under
//              it or to an easier set, and rests it three days between tries; a strong one gets harder sets.
//              Four sets with no gain and it waits two weeks.
//   The SAT    no new skills in its last week, and nothing at all in the last two days.
import { SKILLS72, skill72, type Section72 } from "@/lib/skills/ids72";
import { addDayKey, dayStart } from "@/lib/dates/calendar-days";
import { BACK_ALONE } from "@/lib/vocabulary/returns";
import { BACK_PACK, packsIn, type DeckId } from "@/lib/vocabulary/packs";
import { notKnown, type SkillNow } from "./read";
import { MOST_NEW } from "./minutes";
import { UNDER } from "./skill-map";
import { firstAim, taught, type Classes } from "./classes";
import { EXAMS_PER_WEEK } from "@/lib/exams/start-rule";

export type TaskType = "lesson" | "set" | "trial" | "review" | "cards";
/** Where a set starts, against where the skill's level would start it. */
export type Aim = "easier" | "harder";
export interface PlanTask {
  /** "set:rw-main-idea:2026-12-22": the work, and the day it was first given. */
  id: string;
  type: TaskType;
  /** The skill it is on; for cards, the pack ("transitions-1") or "back" for the ones that are back; for a review of everything, "mistakes". */
  skillId: string;
  aim?: Aim;
  /** A time trial's skills, one to three of one section; the first is `skillId`. */
  skills?: string[];
  /** One short, gentle reason, never a count of misses (founder). The list says only
   *  what the work is (founder, 2026-12-22); this is kept with the day, for the record. */
  why: string;
  /** The day it was first given, YYYY-MM-DD. */
  since: string;
  done?: boolean;
  /** The day it was finished, when that is a later one than its list's (finish.ts). */
  doneOn?: string;
  /** And the moment, since 2026-12-31: the streak goes by the student's own day (student/kept-days.ts). */
  doneAt?: string;
}
export interface StoredDay {
  day: string;
  tasks: PlanTask[];
}
/** The week's focus skills, and the Sunday it began. */
export interface Focus {
  week: string;
  skills: string[];
}
/** A day the level check laid out: the skills it named. */
export interface OpeningDay {
  day: string;
  kind: "practice" | "exam" | "review" | "light" | "rest" | "sat";
  skills: { id: string; was: "missed" | "right" | "untested" }[];
}
export type Skills = Readonly<Record<string, SkillNow>>;
export interface Student {
  skills: Skills;
  satDate: string | null;
  /** New tasks on an ordinary study day, from the hours they gave: 1 to 3. */
  size: number;
  /** The weekdays they study, 0 (Sunday) to 6. */
  studyDays: readonly number[];
  /** Strong in the section (read.ts isStrong): stuck, they push on instead of stepping back. */
  strong: Readonly<Record<Section72, boolean>>;
  /** What two flat exams in a row ask for more of. */
  tilt?: "lessons" | "trials" | null;
  /** The clock costs them points (the student profile): what they know is timed sooner. */
  clock?: boolean;
  /** The level check's first seven days. */
  opening?: readonly OpeningDay[];
  /** Skills with a missed question still to put right (absent: every skill). */
  toReview?: readonly string[];
  /** Packs of flashcards finished before the days in `history`. */
  packs?: readonly string[];
  /** Flashcards that are back today (src/lib/vocabulary/returns.ts): enough of them take a new pack's place. */
  cardsBack?: number;
  /** Their math and English classes: what to expect of a skill with few answers (classes.ts). */
  classes?: Classes | null;
}

/** The Daily 10 and the Challenge. */
export const DAILY_THINGS = 2;
export const MOST_THINGS = 8;
/** As many as a day's row holds (20261222060000_study_plan.sql), work done ahead of its day included. */
export const MOST_KEPT = 12;
export const CARRY_DAYS = 3;
export const AWAY_DAYS = 3;
const REST_DAYS = 3;
const PAUSE_DAYS = 14;
const LESSON_AGAIN_DAYS = 21;
const TRIALS_A_WEEK = 2;
const TASKS_A_SKILL_A_WEEK = 3;
const MOST_LEAN = 0.7;
const REVIEW_AGAIN_DAYS = 7;
/** Days between packs: every other day, and rarer when the day only has room for one new task. */
const cardsEvery = (size: number) => (size > 1 ? 2 : 5);
const EXAM_EVERY_DAYS = 14;
const FREE_DAYS = 3;
const PROFICIENT = 3;
/** The review of every recent mistake, not one skill's. */
export const ALL_MISTAKES = "mistakes";

const gap = (from: string, to: string) =>
  Math.round((dayStart(to).getTime() - dayStart(from).getTime()) / 86_400_000);
const sectionOf = (id: string): Section72 | undefined => skill72(id)?.section;
export const sundayOf = (day: string) => addDayKey(day, -dayStart(day).getDay());

/** Every pack of flashcards in the order the plan hands them out: the transitions, then vocabulary taking
 *  turns with prefixes and roots. A student who misses words more than transitions starts on the words. */
export function packOrder(first: "transitions" | "words" = "transitions"): string[] {
  const ids = (deck: DeckId) => packsIn(deck).map((p) => p.id);
  const words = ids("words");
  const parts = [...ids("prefixes"), ...ids("roots")];
  const turns = Array.from({ length: Math.max(words.length, parts.length) }, (_, i) => [
    words[i],
    parts[i],
  ]).flat();
  const rest = turns.filter((id) => id !== undefined);
  const transitions = ids("transitions");
  return first === "words"
    ? [...rest.slice(0, 6), ...transitions, ...rest.slice(6)]
    : [...transitions, ...rest];
}

/** The packs a student has been through. */
export const packsDone = (days: readonly StoredDay[]) =>
  days.flatMap((d) => d.tasks.filter((t) => t.type === "cards" && t.done).map((t) => t.skillId));

const troubled = (s: SkillNow | undefined) =>
  !!s && s.reading !== "fine" && s.reading !== "unknown" && s.reading !== "slow";
const WORD_SKILLS = ["rw-precise-word-choice", "rw-advanced-vocabulary", "rw-meaning-in-context"];
const LINK_SKILLS = [
  "rw-transitions-adding-on",
  "rw-transitions-contrast",
  "rw-transitions-cause-and-sequence",
];

type Work = Pick<PlanTask, "type" | "skillId" | "aim" | "skills" | "why">;
/** Every skill a task is on. */
export const skillsOfTask = (t: Pick<PlanTask, "skillId" | "skills">) => t.skills ?? [t.skillId];

/** What the plan has already given, read from its own days. */
function given(history: readonly StoredDay[]) {
  const all = new Map<string, PlanTask>();
  for (const d of history)
    for (const t of d.tasks) all.set(t.id, { ...t, done: t.done || all.get(t.id)?.done });
  const tasks = [...all.values()];
  const last = (id: string, type?: TaskType, done = false) =>
    tasks
      .filter((t) => t.skillId === id && (!type || t.type === type) && (!done || t.done))
      .map((t) => t.since)
      .sort()
      .at(-1);
  // the last day a skill was on the list, carried work too
  const listed = new Map<string, string>();
  for (const d of history)
    for (const t of d.tasks) for (const id of skillsOfTask(t)) listed.set(id, d.day);
  // the last day each skill was given a time trial, alone or beside others
  const trialed = new Map<string, string>();
  for (const t of tasks)
    if (t.type === "trial")
      for (const id of skillsOfTask(t))
        if (t.since > (trialed.get(id) ?? "")) trialed.set(id, t.since);
  return { tasks, last, listed, trialed };
}

/** Known well enough to be timed, and not yet passed at the fastest pace. Accuracy comes first: a skill
 *  still being learned is never put against the clock. */
const readyForTrial = (s: SkillNow | undefined, clock = false) =>
  !!s &&
  !s.fastest &&
  (s.reading === "slow" ||
    (s.level >= (clock ? PROFICIENT - 1 : PROFICIENT) && s.reading === "fine" && s.answered >= 8));
const TRIAL_SKILLS = 3;

/** One to three skills for a trial: `id` and the ones like it that are ready too, the same domain first,
 *  then the most to gain. */
function trialSkills(
  id: string,
  { skills, clock }: Student,
  open: (id: string) => boolean
): string[] {
  const own = skill72(id);
  const like = SKILLS72.filter(
    (s) =>
      s.id !== id && s.section === own?.section && readyForTrial(skills[s.id], clock) && open(s.id)
  ).sort(
    (a, b) =>
      Number(b.domain === own?.domain) - Number(a.domain === own?.domain) ||
      skills[b.id].gain - skills[a.id].gain
  );
  return [id, ...like.slice(0, TRIAL_SKILLS - 1).map((s) => s.id)];
}

/** The work that would mend a skill now, or null when it is better left alone today. */
function workFor(
  id: string,
  day: string,
  student: Student,
  past: ReturnType<typeof given>,
  /** The week has room for another time trial. */
  timed = true
): Work | null {
  const s = student.skills[id];
  const section = sectionOf(id);
  if (!s || !section) return null;
  const { reading } = s;
  const lesson = past.last(id, "lesson", true);
  const recentLesson = lesson !== undefined && gap(lesson, day) < LESSON_AGAIN_DAYS;
  const of = { skillId: id };

  const refreshed = past.last(id, "review");
  const canReview = student.toReview?.includes(id) ?? true;
  if (reading === "forgot" && canReview && !(refreshed && gap(refreshed, day) < REVIEW_AGAIN_DAYS))
    return { ...of, type: "review", why: "A quick refresh" };
  // a skill below Gold takes turns, a trial and then a set: only a set makes it Gold (founder, 2026-12-29)
  const trial = past.trialed.get(id);
  const setsTurn =
    s.level < PROFICIENT && (!timed || (!!trial && trial > (past.last(id, "set") ?? "")));
  if (readyForTrial(s, student.clock) && !setsTurn)
    return { ...of, type: "trial", why: "You know this. Now pick up the pace" };

  if (s.level >= PROFICIENT && !troubled(s)) return null;

  // stuck: sets that no longer move it
  if (s.flat >= 2 && s.level < PROFICIENT) {
    const tried = [s.lastSet, past.last(id)]
      .filter((d) => !!d)
      .sort()
      .at(-1);
    const rested = tried ? gap(tried, day) : Infinity;
    if (s.flat >= 4) {
      if (rested < PAUSE_DAYS) return null;
      return { ...of, type: "lesson", why: "A fresh start on this one" };
    }
    if (student.strong[section])
      return rested < 2 ? null : { ...of, type: "set", aim: "harder", why: "One more push" };
    if (rested < REST_DAYS) {
      const under = (UNDER[id] ?? []).find((u) => (student.skills[u]?.level ?? 0) < 2);
      if (!under) return null;
      const had = past.last(under, "lesson", true);
      return {
        skillId: under,
        type: had ? "set" : "lesson",
        ...(had ? { aim: "easier" as const } : {}),
        why: `A step toward ${skill72(id)?.name ?? "the next one"}`,
      };
    }
    // back easier first, then at its own level
    return {
      ...of,
      type: "set",
      ...(s.flat === 2 ? { aim: "easier" as const } : {}),
      why: "One step at a time",
    };
  }

  const again = student.tilt === "lessons" && lesson !== undefined && gap(lesson, day) >= 10;
  // what a class has not finished teaching starts with its lesson, for a strong student too; what it finished
  // starts with a set
  const where = taught(id, student.classes, s);
  if ((where === "later" || where === "now") && !lesson && (!s.answered || s.missed))
    return { ...of, type: "lesson", why: "Something new" };
  if (where === "finished" && !lesson && !s.answered)
    return { ...of, type: "set", why: "A quick refresh" };
  // a strong student learns more from questions than from a lesson, until the misses are plain
  if (student.strong[section] && !lesson && s.answered < 8 && reading !== "ceiling")
    return { ...of, type: "set", why: "Something new" };
  if (notKnown(reading))
    return recentLesson && !again
      ? { ...of, type: "set", aim: "easier", why: "Build it up step by step" }
      : {
          ...of,
          type: "lesson",
          why: lesson ? "Let's go back over this one" : "Let's work on this one",
        };
  if (reading === "slips") return { ...of, type: "set", why: "Go for every one right" };
  if (reading === "rushing") return { ...of, type: "set", why: "Let's take this one slower" };
  if (reading === "doubting") return { ...of, type: "set", why: "Trust your first read" };
  if (reading === "ceiling")
    return { ...of, type: "set", aim: "harder", why: "Ready for harder ones" };
  // right so far on what little was asked: straight to a set
  if (reading === "unknown" && s.level === 0 && !lesson && !(s.answered && s.missed))
    return s.answered > 0
      ? { ...of, type: "set", why: "See how far you can take it" }
      : { ...of, type: "lesson", why: "Something new" };
  return { ...of, type: "set", why: "Keep it moving up" };
}

/** How much of the work goes to Reading and Writing: by what there is to gain, 30% to 70%. */
export function lean(skills: Skills): number {
  const sum = (section: Section72) =>
    SKILLS72.filter((s) => s.section === section && (skills[s.id]?.level ?? 0) < PROFICIENT)
      .map((s) => skills[s.id]?.gain ?? 0)
      .reduce((a, b) => a + b, 0);
  const rw = sum("Reading and Writing");
  const all = rw + sum("Math");
  return all ? Math.min(MOST_LEAN, Math.max(1 - MOST_LEAN, rw / all)) : 0.5;
}

/** The three or four skills a week is about: the most to gain, in both sections, no more than two from one
 *  domain, and none that is resting. */
export function weekFocus(day: string, student: Student, history: readonly StoredDay[]): Focus {
  const past = given(history);
  const count = student.size >= MOST_NEW ? 4 : 3;
  const share = lean(student.skills);
  const mostRw = Math.min(count - 1, Math.max(1, Math.round(count * share)));
  const most: Record<Section72, number> = {
    "Reading and Writing": mostRw,
    Math: count - mostRw,
  };
  const ranked = SKILLS72.filter((s) => {
    const now = student.skills[s.id];
    if (!now || (now.level >= PROFICIENT && !troubled(now))) return false;
    const work = workFor(s.id, day, student, past);
    return work !== null || now.flat < 4;
  }).sort((a, b) => student.skills[b.id].gain - student.skills[a.id].gain);
  const picked: typeof ranked = [];
  const fits = (s: (typeof ranked)[number], strict: boolean) =>
    !picked.includes(s) &&
    (!strict ||
      (picked.filter((p) => p.section === s.section).length < most[s.section] &&
        picked.filter((p) => p.domain === s.domain).length < 2));
  for (const strict of [true, false])
    for (const s of ranked) if (picked.length < count && fits(s, strict)) picked.push(s);
  return { week: sundayOf(day), skills: picked.map((s) => s.id) };
}

/** New tasks today: the size their hours give, one more after a day fully done, one fewer when most of
 *  their last days' work was left. */
function sizeOf(day: string, size: number, history: readonly StoredDay[]): number {
  const studied = history.filter((d) => d.tasks.length > 0);
  const before = studied.at(-1);
  if (!before) return size;
  const lately = given(studied.slice(-4)).tasks;
  const done = lately.filter((t) => t.done).length;
  if (lately.length >= 3 && done / lately.length < 0.5) return Math.max(1, size - 1);
  const ahead = gap(before.day, day) <= AWAY_DAYS && before.tasks.every((t) => t.done);
  return Math.min(MOST_NEW, ahead ? size + 1 : size);
}

export function buildDay(input: {
  day: string;
  student: Student;
  /** Earlier days, oldest first, each task marked done or not. */
  history: readonly StoredDay[];
  focus: Focus | null;
}): PlanTask[] {
  const { day, student, history, focus } = input;
  const { skills } = student;
  const toSat = student.satDate ? gap(day, student.satDate) : Infinity;
  if (toSat >= 0 && toSat <= 2) return [];

  const past = given(history);
  const seen = history.at(-1);
  const away = seen ? gap(seen.day, day) : 0;
  const before = history.filter((d) => d.tasks.length > 0).at(-1);
  const mended = (t: PlanTask) =>
    t.type !== "cards" && t.skillId !== ALL_MISTAKES && t.type !== "review" && t.type !== "trial"
      ? (skills[t.skillId]?.level ?? 0) >= PROFICIENT
      : false;
  const room = MOST_THINGS - DAILY_THINGS;
  // the newest unfinished work stays; there is always room for something new
  const carried = (before && away < AWAY_DAYS ? before.tasks : [])
    .filter((t) => !t.done && !past.tasks.some((p) => p.id === t.id && p.done))
    .filter((t) => gap(t.since, day) <= CARRY_DAYS && !mended(t))
    .sort((a, b) => b.since.localeCompare(a.since))
    .slice(0, room - 1);

  const picked: Work[] = [];
  const taken = new Set(carried.flatMap(skillsOfTask));
  const add = (w: Work) => {
    picked.push(w);
    for (const id of skillsOfTask(w)) taken.add(id);
  };
  const opening = student.opening?.find((o) => o.day === day);
  const newToday = opening ? MOST_NEW : sizeOf(day, student.size, history);
  const spots = Math.min(newToday, room - carried.length);
  // a lesson done and not yet tried: its set comes before anything new
  const followUps = SKILLS72.flatMap((s) => {
    const lesson = past.last(s.id, "lesson", true);
    const set = past.last(s.id, "set");
    return lesson && gap(lesson, day) <= 10 && (!set || set < lesson) && !taken.has(s.id)
      ? [{ id: s.id, lesson }]
      : [];
  })
    .sort((a, b) => a.lesson.localeCompare(b.lesson))
    .map(
      ({ id }): Work => ({
        type: "set",
        skillId: id,
        ...(notKnown(skills[id]?.reading) ? { aim: "easier" as const } : {}),
        why: "Try the lesson you just did",
      })
    );

  if (opening) {
    if (
      (opening.kind === "review" || opening.kind === "light") &&
      (student.toReview?.length ?? 1) > 0
    )
      add({ type: "review", skillId: ALL_MISTAKES, why: "Go back over what you missed" });
    // the skills its result page named for the day, whatever else there is
    for (const k of opening.skills)
      if (!taken.has(k.id))
        add({
          type:
            k.was === "right" ||
            (k.was === "untested" && taught(k.id, student.classes) === "finished")
              ? "set"
              : "lesson",
          skillId: k.id,
          why: {
            missed: "From your level check",
            right: "Keep it moving up",
            untested: "Something new",
          }[k.was],
        });
    if (opening.kind === "practice" || opening.kind === "review")
      for (const f of followUps) if (picked.length < spots && !taken.has(f.skillId)) add(f);
  } else if (student.studyDays.includes(dayStart(day).getDay())) {
    const lastPack = past.tasks
      .filter((t) => t.type === "cards")
      .some((t) => gap(t.since, day) < cardsEvery(student.size));
    const behind = new Set([...(student.packs ?? []), ...packsDone(history)]);
    const words = WORD_SKILLS.some((id) => troubled(skills[id]));
    const links = LINK_SKILLS.some((id) => troubled(skills[id]));
    // a pack takes one of the day's places, never the only one, and not beside one still to do
    const pack =
      before && spots > 1 && !lastPack && !carried.some((t) => t.type === "cards")
        ? (student.cardsBack ?? 0) >= BACK_ALONE
          ? BACK_PACK
          : packOrder(
              student.classes?.english === "esl" || (words && !links) ? "words" : "transitions"
            ).find((id) => !behind.has(id))
        : undefined;
    const want = pack ? spots - 1 : spots;
    // no more than half of a longer day is follow-ups, so new skills keep coming
    for (const f of followUps.slice(0, Math.max(1, want - 1))) if (picked.length < want) add(f);

    const sunday = sundayOf(day);
    const week = past.tasks.filter((t) => t.since >= sunday);
    const share = lean(skills);
    const fresh = (id: string) => {
      const last = past.listed.get(id);
      return !last || gap(last, day) >= 2;
    };
    const trialsMost = student.tilt === "trials" ? TRIALS_A_WEEK * 2 : TRIALS_A_WEEK;
    const timed = week.filter((t) => t.type === "trial").length < trialsMost;
    const pool = SKILLS72.flatMap((s): (Work & { from: string; score: number })[] => {
      if (taken.has(s.id) || !fresh(s.id)) return [];
      if (week.filter((t) => skillsOfTask(t).includes(s.id)).length >= TASKS_A_SKILL_A_WEEK)
        return [];
      const work = workFor(s.id, day, student, past, timed);
      if (!work || taken.has(work.skillId) || !fresh(work.skillId)) return [];
      // the SAT's last week mends what is known, it starts nothing
      if (toSat >= 0 && toSat <= 7 && work.type === "lesson" && skills[s.id].answered === 0)
        return [];
      const inFocus = focus?.skills.includes(s.id) ? 4 : 1;
      return [{ ...work, from: s.id, score: skills[s.id].gain * inFocus }];
    }).sort((a, b) => b.score - a.score);
    const trials = () =>
      week.filter((t) => t.type === "trial").length +
      picked.filter((t) => t.type === "trial").length;
    while (picked.length < want) {
      const on = [...week, ...picked].flatMap((t) => sectionOf(t.skillId) ?? []);
      const rw = on.filter((s) => s === "Reading and Writing").length;
      const side: Section72 = rw < share * (on.length + 1) - 0.5 ? "Reading and Writing" : "Math";
      const open = pool.filter(
        (c) =>
          !taken.has(c.skillId) &&
          !taken.has(c.from) &&
          (c.type !== "trial" || (trials() < trialsMost && !picked.some((p) => p.type === "trial")))
      );
      // one trial a week for a student with skills ready for it, from the middle of the week
      const timed =
        trials() === 0 && !picked.length && dayStart(day).getDay() >= 3 && spots > 1
          ? open.find((c) => c.type === "trial")
          : undefined;
      const next = timed ?? open.find((c) => sectionOf(c.skillId) === side) ?? open[0];
      if (!next) break;
      const { from, score: _score, ...work } = next;
      add(
        work.type === "trial"
          ? { ...work, skills: trialSkills(from, student, (id) => !taken.has(id) && fresh(id)) }
          : work
      );
      taken.add(from);
    }
    if (pack) add({ type: "cards", skillId: pack, why: "Flashcards" });
  }
  return [
    ...picked.map((w) => {
      const aim =
        w.type === "set"
          ? (w.aim ??
            firstAim(
              w.skillId,
              student.classes,
              skills[w.skillId],
              student.strong[sectionOf(w.skillId) ?? "Math"]
            ))
          : w.aim;
      return { ...w, ...(aim ? { aim } : {}), id: `${w.type}:${w.skillId}:${day}`, since: day };
    }),
    ...carried,
  ];
}

/** The Pro guarantee as the exams see it: its days, and the full-length exams it needs inside them. */
export interface ExamGoal {
  startDay: string;
  lastDay: string;
  exams: number;
}

/** The fewest days between two exams that keeps any 7 days at three (EXAMS_PER_WEEK, exams/start-rule.ts). */
const EXAM_APART = 3;

/**
 * The next exam of a student on the Pro guarantee, or null when the count is met or its days are over:
 * what is still needed, spread over the days left, on their own exam day while a week or more fits
 * between two. Never more than three in any 7 days, and never in the SAT's own week unless the count
 * cannot be met without it (then only the two days before it, and the SAT day, stay free).
 */
function examForGoal(
  goal: ExamGoal,
  { today, taken, satDate, weekday }: ExamDueInput & { weekday: number }
): string | null {
  const days = [...taken].sort();
  const left = goal.exams - days.filter((d) => d >= goal.startDay && d <= goal.lastDay).length;
  if (left <= 0 || today > goal.lastDay) return null;
  const last = days.at(-1);
  const third = days.at(-EXAMS_PER_WEEK);
  const soonest = [
    today,
    ...(last ? [addDayKey(last, EXAM_APART)] : []),
    ...(third ? [addDayKey(third, 7)] : []),
  ]
    .sort()
    .at(-1)!;
  const pace = (end: string, first = soonest): string | null => {
    const from = last && last > goal.startDay ? last : goal.startDay;
    const every = Math.max(EXAM_APART, Math.floor(gap(from, end) / left));
    const by = addDayKey(from, every);
    // the last of their exam days that keeps the pace, or once that has passed, the next one from which
    // an exam a week still gets there
    const on = addDayKey(by, -((dayStart(by).getDay() - weekday + 7) % 7));
    const next = addDayKey(first, (weekday - dayStart(first).getDay() + 7) % 7);
    const day =
      on >= first && gap(from, on) >= 5
        ? on
        : gap(next, end) >= (left - 1) * 7
          ? next
          : by > first
            ? by
            : first;
    return day <= end ? day : null;
  };
  const clear = satDate && satDate >= today ? addDayKey(satDate, -6) : null;
  if (!satDate || !clear) return pace(goal.lastDay);
  const beside = gap(goal.lastDay, satDate);
  // the SAT that ends the guarantee: every exam before its week, when they still fit
  if (beside >= 0 && beside < 6 && gap(soonest, clear) >= (left - 1) * EXAM_APART)
    return pace(clear);
  const day = pace(goal.lastDay);
  if (!day || day <= clear || day > satDate) return day;
  if (beside < 0) {
    // an SAT inside the days: the exam waits until after it, when the rest still fit
    const after = [addDayKey(satDate, 1), soonest].sort().at(-1)!;
    if (gap(after, goal.lastDay) >= (left - 1) * EXAM_APART) return pace(goal.lastDay, after);
  }
  return gap(day, satDate) > 2 ? day : null;
}

interface ExamDueInput {
  today: string;
  /** The day the plan began. */
  startedOn: string;
  /** The days full-length exams were finished. */
  taken: readonly string[];
  satDate: string | null;
  /** Free holds one full-length exam. */
  free: boolean;
  /** The weekday exams are taken, 0 (Sunday) to 6. */
  weekday?: number;
  /** A student working toward the Pro guarantee. */
  goal?: ExamGoal | null;
}

/** The day the next full-length exam is due (Saturday, or their last study day), or null when none is. */
export function examDue(input: ExamDueInput): string | null {
  const { today, startedOn, taken, satDate, free, weekday = 6, goal } = input;
  if (free && taken.length > 0) return null;
  if (goal && taken.filter((d) => d >= goal.startDay).length < goal.exams && today <= goal.lastDay)
    return examForGoal(goal, { ...input, weekday });
  const last = [...taken].sort().at(-1);
  const earliest = last ? addDayKey(last, EXAM_EVERY_DAYS - 6) : addDayKey(startedOn, 2);
  const from = earliest > today ? earliest : today;
  const due = addDayKey(from, (weekday - dayStart(from).getDay() + 7) % 7);
  // no full-length exam in the week of the SAT itself
  if (satDate && satDate >= today && gap(due, satDate) < 6) return null;
  return due;
}

/** On Free the first days of the plan are open; after them its tasks wait behind the trial. */
export const planOpenOnFree = (startedOn: string, today: string) =>
  gap(startedOn, today) < FREE_DAYS;
