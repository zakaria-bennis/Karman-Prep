// A made-up student's exams for /dev/exam-list. Every score and date is invented.
import { PLACEMENT_FORM, examLevel } from "@/lib/exams/placement";
import type { ExamsPage } from "@/lib/exams/left-to-fix";
import type { ExamListItem } from "@/lib/exams/service";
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
  "running",
] as const;
export type ExamListState = (typeof EXAM_LIST_STATES)[number];

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const ZONE = "America/Chicago";
const SCORES: Record<number, [number, number]> = {
  [PLACEMENT_FORM]: [580, 600],
  1: [600, 610],
  2: [590, 600],
  3: [610, 650],
};
const FORMS = [PLACEMENT_FORM, ...Array.from({ length: 20 }, (_, i) => i + 1)];
/** How many days ago each exam taken was finished, oldest first. */
const SPREAD = [23, 16, 9, 2];
const BUSY = [6, 4, 2, 1];

export function examListFixture(state: ExamListState, now: Date): ExamsPage {
  const usedUp = state === "week" || state === "fixed";
  const sessions = state === "tutor" || state === "class";
  const limit =
    state === "free" || state === "placement" ? 0 : state === "pro" || sessions ? 20 : 5;
  const done = state === "placement" ? -1 : state === "free" ? 0 : 3;
  const taken = (form: number) =>
    done >= 0 && (form === PLACEMENT_FORM || (form <= done && form >= 1));
  const first = FORMS.find((form) => !taken(form)) ?? null;
  // an exam still running has its sitting, so the next in order is the one after it
  const running = state === "running" ? first : null;
  const next = running === null ? first : running + 1;
  const at = now.getTime();
  // three started in the last 7 days: the oldest leaves the count in 1 day 5 h 20 min
  const ago = usedUp || state === "last" ? BUSY : SPREAD;
  const exams: ExamListItem[] = FORMS.map((form, index) => {
    const split = taken(form) ? SCORES[form] : undefined;
    return {
      form,
      status: taken(form)
        ? "done"
        : form === running
          ? "in-progress"
          : form !== PLACEMENT_FORM && form > limit
            ? "upgrade"
            : form === next
              ? "next"
              : "later",
      total: split ? split[0] + split[1] : null,
      reading: split?.[0] ?? null,
      math: split?.[1] ?? null,
      level: examLevel(form),
      completedAt: split ? new Date(at - ago[index] * DAY + 3 * HOUR).toISOString() : null,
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
          : state === "pro"
            ? "pro"
            : sessions
              ? "cohort"
              : "practice",
      limit,
    },
    running,
    // "fixed": the week is used up too, with every mistake put right
    fix: state === "week" ? { form: 3, left: 27 } : null,
  };
}
