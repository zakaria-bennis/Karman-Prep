// The tutor's Homework page as plain data (founder, 2026-12-30): every student's homework with its due day,
// score and status, who has none, and the days new homework is due. Pure, so it is unit-tested
// (homework-list.test.ts). Read by homework-list-server.ts; chosen by homework-offers.ts.
import { addDayKey } from "@/lib/dates/calendar-days";
import { skill72 } from "@/lib/skills/ids72";
import { dayIn } from "./paged";

/**
 * Where one piece of homework stands.
 *   ready       chosen, and not given yet
 *   assigned    the student has it and has not started
 *   started     some of it is done, and it is not past its day
 *   done        turned in by its day
 *   late        turned in after its day
 *   incomplete  past its day and not finished
 */
export type HomeworkState = "ready" | "assigned" | "started" | "done" | "late" | "incomplete";

export interface HomeworkItem {
  /** tutor_homework.id; a skill's id while it is only chosen. */
  id: string;
  title: string;
  /** YYYY-MM-DD */
  dueOn: string;
  state: HomeworkState;
  /** "7/8", or an exam's total; null until it is turned in. */
  score: string | null;
  /** "4 of 8 done", said of one that is incomplete. */
  progress: string;
  /** The tutor asking may take it back: theirs, and not turned in. */
  mine: boolean;
}

export interface StudentHomework {
  clerkId: string;
  /** The student's own time zone, by which a day is over. */
  zone: string;
  items: HomeworkItem[];
}

/** A finished piece leaves the list this many days after it was turned in, or was due if that is later. */
export const KEPT_DAYS = 7;
/** The most Assign all gives one student. */
export const OFFER_MAX = 3;

/** What the rules need of a row of tutor_homework. */
export interface HomeworkFacts {
  id: string;
  title: string;
  dueOn: string;
  /** When it was turned in (ISO), or null. */
  doneAt: string | null;
  /** Questions right and asked, or an exam's total, once it is turned in. */
  score: string | null;
  /** Answered so far, of how many. Null: begun or not is all that is known. */
  answered: number;
  of: number | null;
  mine: boolean;
}

export function stateOf(
  h: Pick<HomeworkFacts, "dueOn" | "doneAt" | "answered">,
  zone: string,
  nowMs: number
): HomeworkState {
  if (h.doneAt) return dayIn(zone, Date.parse(h.doneAt)) > h.dueOn ? "late" : "done";
  if (h.dueOn < dayIn(zone, nowMs)) return "incomplete";
  return h.answered > 0 ? "started" : "assigned";
}

const ORDER: Record<HomeworkState, number> = {
  incomplete: 0,
  started: 1,
  assigned: 1,
  ready: 1,
  late: 2,
  done: 2,
};

/** A student's homework in order: what is incomplete, then what is open by its day, then what was turned in lately. */
export function itemsOf(
  rows: readonly HomeworkFacts[],
  zone: string,
  nowMs: number
): HomeworkItem[] {
  const since = addDayKey(dayIn(zone, nowMs), -KEPT_DAYS);
  return rows
    .filter((h) => !h.doneAt || h.dueOn >= since || dayIn(zone, Date.parse(h.doneAt)) >= since)
    .map((h) => ({
      id: h.id,
      title: h.title,
      dueOn: h.dueOn,
      state: stateOf(h, zone, nowMs),
      score: h.doneAt ? h.score : null,
      progress: h.of
        ? `${Math.min(h.answered, h.of)} of ${h.of} done`
        : h.answered
          ? "Started"
          : "Not started",
      mine: h.mine && !h.doneAt,
    }))
    .sort(
      (a, b) =>
        ORDER[a.state] - ORDER[b.state] ||
        // what is turned in, the latest first
        (ORDER[a.state] === 2 ? b.dueOn.localeCompare(a.dueOn) : a.dueOn.localeCompare(b.dueOn))
    );
}

/** What of it one row holds: three at most, unless more than that is still open. The folders count the rest. */
export const onRow = (items: readonly HomeworkItem[]): HomeworkItem[] =>
  items.filter((x, i) => i < 3 || ORDER[x.state] < 2);

/** Whether a student has homework: something still open, or something turned in before its day has passed. */
export const hasHomework = (
  rows: readonly { dueOn: string | null; done: boolean }[],
  today: string
): boolean => rows.some((h) => !h.done || (h.dueOn !== null && h.dueOn >= today));

/** Whether a student is past studying for the SAT: the day has passed, no session is ahead, and they have not
 *  practiced since. One who goes on practicing is still here, whatever date is saved. */
export const finishedSat = (
  s: { testDate: string | null; nextAt: string | null; lastActive: string | null },
  zone: string,
  nowMs: number
): boolean => {
  const sat = s.testDate?.slice(0, 10);
  return (
    !!sat &&
    sat < dayIn(zone, nowMs) &&
    !s.nextAt &&
    (!s.lastActive || dayIn(zone, Date.parse(s.lastActive)) <= sat)
  );
};

export interface OfferSkill {
  id: string;
  name: string;
}

/** The skills chosen for one student: what was taught in the last session, what the study plan says of the same
 *  skills first, then the plan's own. With only one of the two, two of that one. Neither: none. */
export function chooseOffer(input: {
  /** Skills the last session's transcript names or was read to teach, in order. */
  taught: readonly string[];
  /** The study plan's, the most points first. */
  plan: readonly string[];
}): OfferSkill[] {
  const { plan } = input;
  const rank = (id: string) => (plan.includes(id) ? plan.indexOf(id) : plan.length);
  const taught = [...new Set(input.taught)].sort((a, b) => rank(a) - rank(b)).slice(0, 2);
  const more = plan.filter((id) => !taught.includes(id));
  return [...taught, ...more.slice(0, taught.length ? OFFER_MAX - taught.length : 2)].flatMap(
    (id) => {
      const skill = skill72(id);
      return skill ? [{ id: skill.id, name: skill.name }] : [];
    }
  );
}

/** The day each of `n` pieces is due, spread evenly up to the next session within two weeks, or else a week
 *  from now: the last one on that day, never one today. */
export function dueDays(n: number, nextAt: string | null, zone: string, nowMs: number): string[] {
  const today = dayIn(zone, nowMs);
  let span = 7;
  if (nextAt) {
    const next = dayIn(zone, Date.parse(nextAt));
    const days = Math.round((Date.parse(next) - Date.parse(today)) / 86_400_000);
    if (days > 0 && days < 14) span = days;
  }
  return Array.from({ length: n }, (_, i) => addDayKey(today, Math.ceil((span * (i + 1)) / n)));
}
