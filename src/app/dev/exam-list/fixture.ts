// A made-up student's exams for /dev/exam-list. Every score and date is invented.
import { PLACEMENT_FORM, examLevel } from "@/lib/exams/placement";
import type { ExamList, ExamListItem } from "@/lib/exams/service";
import { examWindow } from "@/lib/exams/window";

export const EXAM_LIST_STATES = [
  "weekday",
  "saturday",
  "pass",
  "free",
  "pro",
  "placement",
  "running",
] as const;
export type ExamListState = (typeof EXAM_LIST_STATES)[number];

const HOUR = 3_600_000;
const ZONE = "America/Chicago";
const SCORES: Record<number, [number, number]> = {
  [PLACEMENT_FORM]: [580, 600],
  1: [600, 610],
  2: [590, 600],
  3: [610, 650],
};
const FORMS = [PLACEMENT_FORM, ...Array.from({ length: 20 }, (_, i) => i + 1)];

export function examListFixture(state: ExamListState, now: Date): ExamList {
  const limit = state === "free" || state === "placement" ? 0 : state === "pro" ? 20 : 5;
  const done = state === "placement" ? -1 : state === "free" ? 0 : 3;
  const taken = (form: number) =>
    done >= 0 && (form === PLACEMENT_FORM || (form <= done && form >= 1));
  const first = FORMS.find((form) => !taken(form)) ?? null;
  // an exam still running has its sitting, so the next in order is the one after it
  const running = state === "running" ? first : null;
  const next = running === null ? first : running + 1;
  const open = state === "saturday" || state === "pro";
  const at = now.getTime();
  // closed: the real next Saturday (the one after, when today is Saturday)
  const real = examWindow(now, ZONE);
  const coming = real.open ? examWindow(new Date(real.closesAt.getTime() + HOUR), ZONE) : real;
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
      // the Saturdays before the coming one; the placement exam a few days before the first
      completedAt: split
        ? new Date(
            coming.opensAt.getTime() -
              ((done - index + 1) * 7 * 24 - 4) * HOUR -
              (index ? 0 : 96 * HOUR)
          ).toISOString()
        : null,
    };
  });
  return {
    exams,
    next,
    window: {
      open,
      opensAt: open ? new Date(at - 5 * HOUR).toISOString() : coming.opensAt.toISOString(),
      closesAt: open
        ? new Date(at + 13 * HOUR + 20 * 60_000).toISOString()
        : coming.closesAt.toISOString(),
      zone: ZONE,
      anyDay: state === "placement",
    },
    zoneKnown: true,
    passes: state === "pass" ? 2 : 0,
    opensWith: open || state === "placement" ? "window" : state === "pass" ? "pass" : null,
    access: {
      testSwitch: false,
      planId:
        state === "free" || state === "placement" ? "free" : state === "pro" ? "pro" : "practice",
      limit,
    },
    running,
  };
}
