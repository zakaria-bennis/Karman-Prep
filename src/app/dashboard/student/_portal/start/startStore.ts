// The guided start's memory (StartGuide.tsx): which of its three steps this browser has seen done,
// and whether the card is folded away. Kept in the browser: it is a nudge, never a record.
import { useSyncExternalStore } from "react";

export const START_KEY = "kp:start";
export type StartStep = "first" | "exam" | "trial";
export type StartState = { done: StartStep[]; folded: boolean };

const EMPTY: StartState = { done: [], folded: false };
let now: StartState | null = null;
const heard = new Set<() => void>();

function load(): StartState {
  if (now) return now;
  try {
    const kept = JSON.parse(localStorage.getItem(START_KEY) ?? "null") as StartState | null;
    now = kept && Array.isArray(kept.done) ? { done: kept.done, folded: !!kept.folded } : EMPTY;
  } catch {
    now = EMPTY;
  }
  return now;
}

function keep(next: StartState) {
  now = next;
  try {
    localStorage.setItem(START_KEY, JSON.stringify(next));
  } catch {
    /* storage blocked: remembered for this page only */
  }
  heard.forEach((l) => l());
}

export function markStartDone(step: StartStep) {
  const s = load();
  if (!s.done.includes(step)) keep({ ...s, done: [...s.done, step] });
}

export function foldStart(folded: boolean) {
  keep({ ...load(), folded });
}

/** Starts over (the design page's switch and the tests). */
export function resetStart() {
  keep(EMPTY);
}

const subscribe = (l: () => void) => {
  heard.add(l);
  return () => heard.delete(l);
};
export const useStart = () => useSyncExternalStore(subscribe, load, () => EMPTY);
