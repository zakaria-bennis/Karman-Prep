// The study plan's day (founder, 2026-12-22: "The next day's list is going to be rebuilt from what they
// did today and what they obviously missed. We don't want to overwhelm the students"). Pure: what the
// student did goes in, one day's tasks come out; store.ts reads and keeps it.
//   - A day holds the one Daily 10, the Challenge and two plan tasks: five things at most, when the
//     student finished everything the day before.
//   - Work not done carries over, up to eight things in all. Past that the oldest drop off, and nothing
//     is carried more than three days. The Daily 10 and the exams never drop: the Pro guarantee counts
//     them (PRO_GUARANTEE in offer.ts).
//   - After three days away the list starts afresh, so a student comes back to a short one.
//   - What comes first: a set after the lesson they just had, then what they keep missing (its lesson,
//     then its set), then skills never tried, then skills still on the way up.
//   - Every other day, from the second day on, one of the new tasks is a pack of flashcards (founder,
//     2026-12-22): the transitions first, then vocabulary, taking turns with the prefixes and roots.
//   - A full-length exam is due on a Saturday, every second week. It can always be started early. Free
//     holds one exam, so one is due.
//   - The last two days before the SAT add nothing new.
import { SKILLS72, skill72, type Section72 } from "@/lib/skills/ids72";
import { packsIn } from "@/lib/vocabulary/packs";
import { addDayKey, dayStart } from "@/lib/dates/calendar-days";

export type TaskType = "lesson" | "set" | "trial" | "endless" | "cards";
export interface PlanTask {
  /** "set:rw-main-idea:2026-12-22": the work, and the day it was first given. */
  id: string;
  type: TaskType;
  /** The skill it is on; for cards, the pack ("transitions-1"). */
  skillId: string;
  /** One short reason, in the student's words. */
  why: string;
  /** The day it was first given, YYYY-MM-DD. */
  since: string;
  done?: boolean;
}
export interface StoredDay {
  day: string;
  tasks: PlanTask[];
}
/** How a skill has gone lately, and its level (0 to 3). */
export interface SkillState {
  level: number;
  right?: number;
  total?: number;
}

export const NEW_TASKS = 2;
export const NEW_TASKS_AHEAD = 3;
/** The Daily 10 and the Challenge. */
export const DAILY_THINGS = 2;
export const MOST_THINGS = 8;
export const CARRY_DAYS = 3;
export const AWAY_DAYS = 3;
const CARDS_EVERY_DAYS = 2;
const EXAM_EVERY_DAYS = 14;
const FREE_DAYS = 3;
const PROFICIENT = 3;

const gap = (from: string, to: string) =>
  Math.round((dayStart(to).getTime() - dayStart(from).getTime()) / 86_400_000);
const sectionOf = (id: string): Section72 | undefined => skill72(id)?.section;

/** Every pack of flashcards in the order the plan hands them out. */
export const PLAN_PACKS: readonly string[] = (() => {
  const words = packsIn("words");
  const parts = [...packsIn("prefixes"), ...packsIn("roots")];
  const turns = Array.from({ length: Math.max(words.length, parts.length) }, (_, i) => [
    words[i],
    parts[i],
  ]).flat();
  return [...packsIn("transitions"), ...turns].flatMap((p) => (p ? [p.id] : []));
})();

/** The packs a student has been through. */
export const packsDone = (days: readonly StoredDay[]) =>
  days.flatMap((d) => d.tasks.filter((t) => t.type === "cards" && t.done).map((t) => t.skillId));

type Ranked = Chosen & { rank: number };
type Chosen = { type: TaskType; skillId: string; why: string };

/** Everything worth doing next, best first, one entry a skill. */
function candidates(
  skills: Readonly<Record<string, SkillState>>,
  history: readonly StoredDay[]
): Ranked[] {
  const past = history.flatMap((d) => d.tasks);
  const last = (id: string, type: TaskType) =>
    past
      .filter((t) => t.skillId === id && t.type === type && t.done)
      .map((t) => t.since)
      .sort()
      .at(-1);
  return SKILLS72.flatMap((k): Ranked[] => {
    const s = skills[k.id] ?? { level: 0 };
    if (s.level >= PROFICIENT) return [];
    const total = s.total ?? 0;
    const missed = total - (s.right ?? 0);
    const lesson = last(k.id, "lesson");
    const set = last(k.id, "set");
    const of = { skillId: k.id };
    if (lesson && (!set || set < lesson))
      return [{ ...of, type: "set", why: "Try the lesson you just did", rank: 0 }];
    // two misses and at least two in five: once is a slip
    if (missed >= 2 && missed / total >= 0.4)
      return [
        {
          ...of,
          type: lesson ? "set" : "lesson",
          why: `You missed ${missed} of ${total} lately`,
          rank: 1 + (1 - missed / total) / 2,
        },
      ];
    if (s.level === 0 && !total) return [{ ...of, type: "lesson", why: "New skill", rank: 2 }];
    return [{ ...of, type: "set", why: "Keep it moving up", rank: 3 + s.level / 10 }];
  }).sort((a, b) => a.rank - b.rank); // the sort keeps the 72's own order inside a rank
}

export function buildDay(input: {
  day: string;
  skills: Readonly<Record<string, SkillState>>;
  /** Earlier days, oldest first, each task marked done or not. */
  history: readonly StoredDay[];
  satDate: string | null;
  /** Packs of flashcards finished before the days in `history`. */
  packs?: readonly string[];
}): PlanTask[] {
  const { day, skills, history, satDate, packs = [] } = input;
  const before = history.at(-1);
  const away = before ? gap(before.day, day) : 0;
  const toSat = satDate ? gap(day, satDate) : Infinity;
  const open = before && away < AWAY_DAYS ? before.tasks.filter((t) => !t.done) : [];
  if (toSat >= 0 && toSat <= 2) return [];

  const ahead = !!before && away === 1 && before.tasks.length > 0 && open.length === 0;
  const fresh = ahead ? NEW_TASKS_AHEAD : NEW_TASKS;
  const room = MOST_THINGS - DAILY_THINGS;
  // the newest unfinished work stays; there is always room for something new
  const carried = open
    .filter((t) => gap(t.since, day) <= CARRY_DAYS && (skills[t.skillId]?.level ?? 0) < PROFICIENT)
    .sort((a, b) => b.since.localeCompare(a.since))
    .slice(0, room - 1);
  const spots = Math.min(fresh, room - carried.length);
  // a pack takes one of the day's places, never the only one, and not beside one still to do
  const lately = history
    .flatMap((d) => d.tasks)
    .some((t) => t.type === "cards" && gap(t.since, day) < CARDS_EVERY_DAYS);
  const behind = new Set([...packs, ...packsDone(history)]);
  const pack =
    before && spots > 1 && !lately && !carried.some((t) => t.type === "cards")
      ? PLAN_PACKS.find((id) => !behind.has(id))
      : undefined;
  const want = pack ? spots - 1 : spots;

  const taken = new Set(carried.map((t) => t.skillId));
  const pool = candidates(skills, history).filter((c) => !taken.has(c.skillId));
  const picked: Chosen[] = [];
  while (picked.length < want && pool.length) {
    // the two sections take turns, unless what comes next matters more
    const was = picked.at(-1);
    const first = pool[0];
    const other = was
      ? pool.findIndex(
          (c) => sectionOf(c.skillId) !== sectionOf(was.skillId) && c.rank - first.rank < 1
        )
      : 0;
    picked.push(...pool.splice(Math.max(0, other), 1));
  }
  // the third task of a student who is keeping up is a change of pace, on a skill they know a little
  const third = picked[NEW_TASKS_AHEAD - 1];
  if (third && third.type === "set" && (skills[third.skillId]?.level ?? 0) >= 1)
    third.type = dayStart(day).getDate() % 2 ? "endless" : "trial";
  if (pack) picked.push({ type: "cards", skillId: pack, why: "Flashcards" });
  return [
    ...picked.map(({ type, skillId, why }) => ({
      id: `${type}:${skillId}:${day}`,
      type,
      skillId,
      why,
      since: day,
    })),
    ...carried,
  ];
}

/** The Saturday the next full-length exam is due, or null when none is. */
export function examDue(input: {
  today: string;
  /** The day the plan began. */
  startedOn: string;
  /** The days full-length exams were finished. */
  taken: readonly string[];
  satDate: string | null;
  /** Free holds one full-length exam. */
  free: boolean;
}): string | null {
  const { today, startedOn, taken, satDate, free } = input;
  if (free && taken.length > 0) return null;
  const last = [...taken].sort().at(-1);
  const earliest = last ? addDayKey(last, EXAM_EVERY_DAYS - 6) : addDayKey(startedOn, 2);
  const from = earliest > today ? earliest : today;
  const due = addDayKey(from, (6 - dayStart(from).getDay() + 7) % 7);
  // no full-length exam in the week of the SAT itself
  if (satDate && satDate >= today && gap(due, satDate) < 6) return null;
  return due;
}

/** On Free the first days of the plan are open; after them its tasks wait behind the trial. */
export const planOpenOnFree = (startedOn: string, today: string) =>
  gap(startedOn, today) < FREE_DAYS;
