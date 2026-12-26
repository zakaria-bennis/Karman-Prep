// Where a student is in a lesson. Pure, so it is tested: the player, the skill page, the Library's list
// and the server all read it from here. A place is "part:step", never a bare number, so a lesson can gain
// or lose a step without moving anyone to the wrong screen.
import type { Part, Playable } from "./steps";

/** What is kept for one student and one lesson. */
export interface LessonProgress {
  /** Where they left off, "part:step", or null at the start. */
  place: string | null;
  /** The parts they have been through. A rule taught in two lessons counts in both. */
  parts: string[];
  /** The lesson was finished at least once. */
  done: boolean;
  /** When it was last kept, in milliseconds: of two copies, the later one knows where they are. */
  at?: number;
}

export const NONE: LessonProgress = { place: null, parts: [], done: false };

/** Every step of the lesson in order, with the part it is in. */
export const stepsOf = (parts: readonly Part[]) =>
  parts.flatMap((part, p) => part.steps.map((step, s) => ({ part, p, s, step })));

export const placeOf = (partId: string, step: number) => `${partId}:${step}`;

/** The step to open on: the place they left, else the first part they have not done, else the start. */
export function startAt(parts: readonly Part[], mine: LessonProgress, done: readonly string[]) {
  const all = stepsOf(parts);
  if (mine.place) {
    const [id, n] = mine.place.split(":");
    const at = all.findIndex((x) => x.part.id === id && x.s === Number(n));
    if (at >= 0) return at;
    const part = all.findIndex((x) => x.part.id === id);
    if (part >= 0) return part;
  }
  const next = all.findIndex((x) => !done.includes(x.part.id));
  return next > 0 && !mine.done ? next : 0;
}

/** The account's copy and this browser's, as one. Nothing done in either is lost. */
export function merged(
  a: Readonly<Record<string, LessonProgress>>,
  b: Readonly<Record<string, LessonProgress>>
): Record<string, LessonProgress> {
  const out: Record<string, LessonProgress> = { ...a };
  for (const [id, mine] of Object.entries(b)) {
    const other = out[id];
    out[id] = !other
      ? mine
      : {
          place: (mine.at ?? 0) > (other.at ?? 0) ? mine.place : other.place,
          parts: [...new Set([...other.parts, ...mine.parts])],
          done: mine.done || other.done,
          at: Math.max(mine.at ?? 0, other.at ?? 0),
        };
  }
  return out;
}

/** Every part a student has been through, in any lesson. */
export const partsDone = (all: Readonly<Record<string, LessonProgress>>) => [
  ...new Set(Object.values(all).flatMap((p) => p.parts)),
];

export type LessonState = "new" | "going" | "done";

export function stateOf(
  lesson: Pick<Playable, "id" | "parts">,
  all: Readonly<Record<string, LessonProgress>>
): LessonState {
  const mine = all[lesson.id];
  if (mine?.done) return "done";
  const done = partsDone(all);
  const own = lesson.parts.filter((p) => done.includes(p.id)).length;
  if (own === lesson.parts.length) return "done";
  return own > 0 || mine?.place ? "going" : "new";
}
