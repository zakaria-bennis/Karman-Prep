// A made-up student's exams for /dev/exam-list. Every score and date is invented.
import { PLACEMENT_FORM, examLevel, formOfShown, shownNumber } from "@/lib/exams/placement";
import type { ExamsPage } from "@/lib/exams/left-to-fix";
import type { ExamListItem } from "@/lib/exams/list-types";
import { EXAMS_PER_WEEK, dayKey, holdWords, type StartHold } from "@/lib/exams/start-rule";

export const EXAM_LIST_STATES = [
  "open",
  "last",
  "week",
  "fixed",
  "tutor",
  "class",
  "free",
  "pro",
  "placement",
  "first",
  "running",
  "done",
  "unread",
] as const;
export type ExamListState = (typeof EXAM_LIST_STATES)[number];

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const ZONE = "America/Chicago";
const SCORES: Record<number, [number, number]> = {
  0: [580, 600],
  1: [600, 610],
  2: [590, 600],
  3: [610, 650],
};
/** In the order they are taken: the placement exam, then Exam 1 to Exam 20 by the numbers a student sees. */
const FORMS = [PLACEMENT_FORM, ...Array.from({ length: 20 }, (_, i) => formOfShown(i + 1))];
const numberOf = (form: number) => (form === PLACEMENT_FORM ? 0 : (shownNumber(form) ?? 0));
/** How many days ago each exam taken was finished, oldest first. */
const SPREAD = [23, 16, 9, 2];
const BUSY = [6, 4, 2, 1];

export function examListFixture(state: Exclude<ExamListState, "unread">, now: Date): ExamsPage {
  const usedUp = state === "week" || state === "fixed";
  const sessions = state === "tutor" || state === "class";
  const all = state === "pro" || state === "first" || state === "done" || sessions;
  const limit = state === "free" || state === "placement" ? 0 : all ? 20 : 5;
  const done =
    state === "placement" || state === "first"
      ? -1
      : state === "free"
        ? 0
        : state === "done"
          ? 20
          : 3;
  const taken = (form: number) => numberOf(form) <= done;
  const first = FORMS.find((form) => !taken(form)) ?? null;
  // an exam still running has its sitting, so the next in order is the one after it
  const running = state === "running" ? first : null;
  const next = running === null || first === null ? first : FORMS[FORMS.indexOf(first) + 1];
  const at = now.getTime();
  // three started in the last 7 days: the oldest leaves the count in 1 day 5 h 20 min
  const ago = usedUp || state === "last" ? BUSY : SPREAD;
  const exams: ExamListItem[] = FORMS.map((form, index) => {
    // the later ones, taken only by a student who is done, climb a little each time
    const split: [number, number] | undefined = taken(form)
      ? (SCORES[index] ?? [600 + Math.floor(index / 2) * 10, 640 + Math.floor(index / 3) * 10])
      : undefined;
    return {
      form,
      status: taken(form)
        ? "done"
        : form === running
          ? "in-progress"
          : index > limit
            ? "upgrade"
            : form === next
              ? "next"
              : "later",
      total: split ? split[0] + split[1] : null,
      reading: split?.[0] ?? null,
      math: split?.[1] ?? null,
      level: examLevel(form),
      completedAt: split
        ? new Date(
            at - (state === "done" ? (21 - index) * 3 : ago[index]) * DAY + 3 * HOUR
          ).toISOString()
        : null,
    };
  });
  const used = usedUp ? EXAMS_PER_WEEK : state === "last" ? 2 : done > 0 ? 1 : 0;
  const hold: StartHold | null = usedUp
    ? { why: "week", opensAt: new Date(at + DAY + 5 * HOUR + 20 * 60_000) }
    : state === "class"
      ? { why: "session", kind: "class", opensOn: dayKey(at + DAY, ZONE) }
      : null;
  // the words the server would say, made the way it makes them
  const say = hold ? holdWords(hold, now, ZONE) : "";
  return {
    exams,
    next,
    // the made-up Cohort student's next exam is one their tutor chose
    picked: state === "tutor",
    week: { limit: EXAMS_PER_WEEK, used, left: EXAMS_PER_WEEK - used },
    hold: !hold
      ? null
      : hold.why === "week"
        ? { why: "week", opensAt: hold.opensAt.toISOString(), say }
        : { ...hold, say },
    zone: ZONE,
    opensWith: hold ? null : "open",
    access: {
      testSwitch: false,
      planId:
        state === "free" || state === "placement"
          ? "free"
          : state === "pro" || state === "first" || state === "done"
            ? "pro"
            : sessions
              ? "cohort"
              : "practice",
      limit,
    },
    running,
    // "fixed": the week is used up too, with every mistake put right
    fix:
      state === "week"
        ? { form: formOfShown(3), left: 27 }
        : state === "done"
          ? { form: formOfShown(20), left: 12 }
          : null,
  };
}
