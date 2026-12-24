"use client";
// How this student's writing is shown in the quiz, kept in their browser.
import { useSyncExternalStore } from "react";
import type { InkLook } from "@/lib/quiz/ink/types";

const KEY = "karman.quiz.writing";
const LOOKS: readonly InkLook[] = ["written", "tidied", "neat"];
const FIRST: InkLook = "tidied";
const heard = new Set<() => void>();
let kept: InkLook | null = null;

function look(): InkLook {
  if (kept) return kept;
  try {
    const was = localStorage.getItem(KEY) as InkLook | null;
    kept = was && LOOKS.includes(was) ? was : FIRST;
  } catch {
    kept = FIRST; // no storage: the look lasts as long as the page
  }
  return kept;
}

export function setInkLook(next: InkLook): void {
  kept = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // no storage: the look lasts as long as the page
  }
  for (const tell of heard) tell();
}

export const useInkLook = (): InkLook =>
  useSyncExternalStore(
    (tell) => {
      heard.add(tell);
      return () => heard.delete(tell);
    },
    look,
    () => FIRST
  );
