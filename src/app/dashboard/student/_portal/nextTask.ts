// What is left of the student's day, in the order Today lists it, so every ending can name the next thing
// (founder, 2026-12-23: the Challenge first, a short way in; then the Daily 10, then the plan's own tasks). A school class's
// homework comes before all of it (founder, 2026-12-30).
//   tasksLeft    pure: the list, from what the page or the account knows
//   useNextTask  for an activity started anywhere but Today: the next one, which opens on the home page
//   startAtHome  asks the home page for one; the portal turns to it (Shell.tsx), and it starts it
import { useSyncExternalStore } from "react";
import { isLocked } from "@/lib/portal/locks";
import {
  CARDS_MINUTES,
  CHALLENGE_MINUTES,
  DAILY_MINUTES,
  taskMinutes,
} from "@/lib/study-plan/minutes";
import { about, minutesOf as workMinutes } from "@/lib/study-plan/summary";
import type { Work } from "./homeworkData";
import { DAILY, keyOf, startOf } from "./homeworkStart";
import { usePortalData } from "./portalData";
import type { PortalData } from "@/lib/portal/data";
import type { NextStep } from "./play/end-view";
import type { PlayRequest } from "./play/usePlay";

/** The Challenge, among the ids of the day's work. */
export const CHALLENGE = "challenge";

/** Whether the Daily 10 is locked: Free's questions are used up and today's is not begun. A half done one can be
 *  finished (assembler/begun-run.ts). */
export const dailyLocked = (data: Pick<PortalData, "planId" | "access" | "begun">) =>
  isLocked("questions", data.planId, data.access) && !data.begun?.daily;

export type Task = { id: string; name: string; minutes: number; lesson?: true };

/** About how long a piece takes, as the plan, the emails and the Library say it (study-plan/minutes.ts): Today once
 *  counted less for the same piece, and its total was short. One that does not say how many questions it has,
 *  like a cohort post, is 0. */
export const minutesOf = (w: Work) => {
  if (w.task) return taskMinutes(w.task);
  if (w.sort === "cards") return CARDS_MINUTES;
  if (w.sort === "trial") return 20;
  return parseInt(w.much, 10) ? workMinutes({ much: w.much, task: undefined }) : 0;
};

/** Free's questions are used up and this piece asks some. One half done that a wider plan began can be finished. */
export const asksOut = (w: Work, out: boolean) =>
  out &&
  (w.mistakes
    ? !w.mistakes.finishes
    : !w.task?.finishes && ["set", "review", "trial"].includes(w.task?.type ?? ""));
/** Still to do, but the student's plan does not open it: listed with its way on, never counted as left. */
export const held = (w: Work, out: boolean) =>
  w.state !== "done" && (!!w.task?.locked || asksOut(w, out));

/** A class's full-length exam that is due another day: on the list with the class's homework, but never the
 *  first thing a student is sent to, as the plan's own exam is not (founder, 2026-12-23). */
export const laterExam = (w: Work) =>
  !!w.className && !!w.waits && w.state === "todo" && parseInt(w.much, 10) > 60;

export function tasksLeft({
  dailyDone,
  challengeDone,
  work,
  out = false,
  dailyBegun = false,
  real = true,
}: {
  dailyDone: boolean;
  challengeDone: boolean;
  /** The day's work. */
  work: readonly Work[];
  /** Free's questions are used up: only what asks for none of them is offered. */
  out?: boolean;
  /** Today's Daily 10 is half done: it can be finished all the same. */
  dailyBegun?: boolean;
  /** False on the design page, where every piece starts. */
  real?: boolean;
}): Task[] {
  const starts = (w: Work) =>
    !real || !!(w.task || w.review || w.mistakes || w.classWork || w.opens || w.href);
  const pieces = work
    .filter((w) => w.state === "todo" || w.state === "missing")
    .filter((w) => starts(w) && !held(w, out));
  const tasks = (list: readonly Work[]) =>
    list.map((w) => ({
      id: w.id,
      name: w.name,
      minutes: minutesOf(w),
      // its skill's set has the same name and another length
      ...(w.task?.type === "lesson" ? { lesson: true as const } : {}),
    }));
  return [
    ...tasks(pieces.filter((w) => w.className && !laterExam(w))),
    ...(challengeDone ? [] : [{ id: CHALLENGE, name: "Challenge", minutes: CHALLENGE_MINUTES }]),
    ...(dailyDone || (out && !dailyBegun)
      ? []
      : [{ id: DAILY, name: "Daily 10", minutes: DAILY_MINUTES }]),
    ...tasks([...pieces.filter((w) => !w.className), ...pieces.filter(laterExam)]),
  ];
}

/** An ending's step onto a task; null when nothing is left. */
export const stepTo = (task: Task | undefined, go: (id: string) => void): NextStep | null =>
  task
    ? {
        name: task.name,
        ...(task.minutes ? { minutes: about(task.minutes) } : {}),
        ...(task.lesson ? { lesson: true } : {}),
        go: () => go(task.id),
      }
    : null;

let asked: string | null = null;
const heard = new Set<() => void>();
const tell = () => heard.forEach((l) => l());
export function startAtHome(id: string) {
  asked = id;
  tell();
}
/** The home page has it: it is asked for once. */
export function tookTask() {
  asked = null;
  tell();
}
const listen = (l: () => void) => {
  heard.add(l);
  return () => heard.delete(l);
};
export const useAskedTask = () =>
  useSyncExternalStore(
    listen,
    () => asked,
    () => null
  );

/** After `request`, from what the account says is left today. Null when nothing is, or when nobody is
 *  signed in to the portal here (a lesson's strategy quiz on its own page). */
export function useNextTask(request: PlayRequest): NextStep | null {
  const data = usePortalData();
  if (!data) return null;
  const mine = keyOf(request);
  const { homework } = data;
  const left = tasksLeft({
    dailyDone: data.today.dailyDone || request.kind === "daily",
    challengeDone: data.today.challengeDone || request.kind === "challenge",
    work: (homework?.work ?? []).filter(
      (w) => w.from === 0 && !(mine && keyOf(startOf(w, true)) === mine)
    ),
    out: isLocked("questions", data.planId, data.access),
    dailyBegun: !!data.begun?.daily,
  });
  // with no list of their own, only the Challenge follows, and only the Daily 10
  const next = homework
    ? left[0]
    : request.kind === "daily"
      ? left.find((t) => t.id === CHALLENGE)
      : undefined;
  return stepTo(next, startAtHome);
}
