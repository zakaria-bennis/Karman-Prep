"use client";

// What the tutor has finished today, so that Today no longer asks for it: kept in this browser for the day,
// since the page was read before it was done.
import { useSyncExternalStore } from "react";
import type { Task } from "@/lib/tutor-portal/tasks";

export interface DoneTask {
  id: string;
  /** "ended": a session the tutor ended before its hour was over. */
  kind: Task["kind"] | "ended";
}

const KEY = "karman-tutor-done";
const NONE: DoneTask[] = [];
let list: DoneTask[] | null = null;
let day = "";
const hears = new Set<() => void>();
const today = () => new Date().toDateString();

function read(): DoneTask[] {
  if (list && day === today()) return list;
  day = today();
  try {
    const was = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as {
      day: string;
      list: DoneTask[];
    } | null;
    list = was?.day === day && Array.isArray(was.list) ? was.list : NONE;
  } catch {
    list = NONE;
  }
  return list;
}

export function markDone(task: DoneTask) {
  const now = read();
  if (!now.some((d) => d.id === task.id)) keep([...now, task]);
}

/** Taken back: it waits again. */
export function unmarkDone(id: string) {
  const now = read();
  if (now.some((d) => d.id === id)) keep(now.filter((d) => d.id !== id));
}

function keep(next: DoneTask[]) {
  list = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ day, list }));
  } catch {
    // nothing kept: it still counts for this visit
  }
  hears.forEach((f) => f());
}

export const useDoneToday = () =>
  useSyncExternalStore(
    (f) => {
      hears.add(f);
      return () => void hears.delete(f);
    },
    read,
    () => NONE
  );
