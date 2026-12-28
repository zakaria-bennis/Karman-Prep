"use client";
// Every page change in the student portal (Shell.tsx). It is a transition, so the page on screen stays until the next
// one is ready; but a transition gives way to everything else and can wait forever: on a computer with no time to
// spare, behind another one, or for a tab's code that never comes. So a change not made within SURE_MS is made at
// once, with the tab's own panels where it will stand (TabSkeleton) if its code is still coming (founder, 2026-12-28:
// the menu lit Library and Progress and stayed on Homework).
import { startTransition, useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { giveWay } from "@/lib/flight/strain";

/** How long the smooth way may take. */
export const SURE_MS = 1000;
/** Slower than this, what moves for its own sake holds still until the page is there. */
const SLOW_MS = 150;

export function useSureMove(): (change: () => void) => void {
  const [landed, setLanded] = useState(0);
  const asked = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const slow = useRef<ReturnType<typeof setTimeout>>(undefined);
  const rest = useCallback(() => {
    clearTimeout(timer.current);
    clearTimeout(slow.current);
    giveWay(false);
  }, []);
  useEffect(() => {
    if (landed === asked.current) rest();
  }, [landed, rest]);
  useEffect(() => rest, [rest]);
  return useCallback((change) => {
    const mine = ++asked.current;
    const move = () => {
      change();
      setLanded(mine);
    };
    clearTimeout(timer.current);
    clearTimeout(slow.current);
    slow.current = setTimeout(() => giveWay(true), SLOW_MS);
    timer.current = setTimeout(() => flushSync(move), SURE_MS);
    startTransition(move);
  }, []);
}
