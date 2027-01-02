"use client";
// The practice a student's school class is in now (src/lib/school/practice.ts). A seated student's portal asks
// for it now and then while it is in view, more often during one: when their teacher starts one, the skill's page comes up by
// itself, once, with the time left and Start alone; when it is over the page is itself again. A question on the
// screen as the time runs out is finished first (RunPlay.tsx).
import { useEffect, useRef, useSyncExternalStore } from "react";
import type { LivePractice } from "@/lib/school/practice";
import { readPlay } from "./play/readPlay";
import { useQuizOn } from "./play/quizUp";
import { everySkill, type Found } from "./progressBreakdowns";
import { classScope } from "@/lib/play/class-scope";
import { skill72 } from "@/lib/skills/ids72";

export interface ClassPractice extends Omit<LivePractice, "left"> {
  /** When its time is up, on performance.now(). */
  ends: number;
}

/** Between two asks: when none is on or theirs is done, and during one. A student who is done still asks: their
 *  teacher may end it early and start another. */
const QUIET_MS = 30_000;
const LIVE_MS = 10_000;

let now: ClassPractice | null = null;
/** When each practice seen on this page ends, or ended. */
const ends = new Map<string, number>();
const heard = new Set<() => void>();

function keep(next: ClassPractice | null) {
  // gone before its time: the teacher ended it
  if (now && now.id !== next?.id)
    ends.set(now.id, Math.min(ends.get(now.id) ?? 0, performance.now()));
  if (next) ends.set(next.id, next.ends);
  now = next;
  heard.forEach((l) => l());
}

async function look() {
  const read = await readPlay("class-practice").catch(() => null);
  // not read: what is known stands until its own end
  if (!read?.ok) return;
  const { left = 0, ...rest } = read.value ?? {};
  keep(
    read.value ? { ...(rest as Omit<LivePractice, "left">), ends: performance.now() + left } : null
  );
}

/** Asks again at once: a student has just finished it. */
export const lookAgain = () => void look();

/** Whether a run is a practice in class. */
export const isPractice = (assignmentId: string | undefined): boolean =>
  !!assignmentId && ends.has(assignmentId);

/** Whether a run is a practice in class whose time is up, or that the teacher ended. */
export function practiceOver(scope: string | null | undefined): boolean {
  for (const [id, at] of ends) if (scope === classScope(id)) return performance.now() >= at;
  return false;
}

const subscribe = (l: () => void) => {
  heard.add(l);
  return () => void heard.delete(l);
};

/** The practice the class is in on this skill, or null. */
export function useClassPractice(skillId: string | null): ClassPractice | null {
  const p = useSyncExternalStore(
    subscribe,
    () => now,
    () => null
  );
  return p && p.skillId === skillId ? p : null;
}

/** Listens for a practice, and brings its page up once. */
export function useFollowPractice(listen: boolean, hold: boolean, open: (skill: Found) => void) {
  const quiz = useQuizOn();
  const p = useSyncExternalStore(
    subscribe,
    () => now,
    () => null
  );
  useEffect(() => {
    if (!listen) return;
    if (document.visibilityState === "visible") void look();
    return () => keep(null);
  }, [listen]);
  const every = p && !p.done ? LIVE_MS : QUIET_MS;
  useEffect(() => {
    if (!listen) return;
    let t = 0;
    const wait = () => {
      window.clearInterval(t);
      if (document.visibilityState === "visible") t = window.setInterval(() => void look(), every);
    };
    const seen = () => {
      if (document.visibilityState === "visible") void look();
      wait();
    };
    wait();
    document.addEventListener("visibilitychange", seen);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", seen);
    };
  }, [listen, every]);
  // its time is up here first: nothing is asked for, and the page is itself again
  useEffect(() => {
    if (!p) return;
    const t = window.setTimeout(() => keep(null), Math.max(0, p.ends - performance.now()));
    return () => window.clearTimeout(t);
  }, [p]);
  const brought = useRef<string | null>(null);
  useEffect(() => {
    if (!p || p.done || quiz || hold || brought.current === p.id) return;
    const name = skill72(p.skillId)?.name;
    const found = everySkill.find((f) => f.skill.name === name);
    if (!found) return;
    brought.current = p.id;
    open(found);
  }, [p, quiz, hold, open]);
}
