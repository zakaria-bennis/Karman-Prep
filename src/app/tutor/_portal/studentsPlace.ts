// Students keeps what was searched, the filter and the place in the list while one of its students is open, so
// the way back leads to the same list at the same row. Any other page of the portal lets it go (Shell.tsx).
import { useLayoutEffect, useRef, useState } from "react";

export type Only = "all" | "slipping";
interface Place {
  find: string;
  only: Only;
  /** How far down the page was, in px. */
  top: number;
  /** The row that was pressed: a student's clerk id, or a class's id. */
  row: string;
}
let left: Place | null = null;

/** From 700 wide. A phone opens the list anew, as approved. */
export const isWide = () => window.matchMedia("(min-width: 700px)").matches;

export const leavePlace = (at: Omit<Place, "top">) => {
  left = isWide() ? { ...at, top: window.scrollY } : null;
};
export const forgetPlace = () => {
  left = null;
};

/** The place that was left, and the list put back to it: same scroll, the keyboard on the same row. */
export function useStudentsPlace() {
  const [back] = useState(() => (left && isWide() ? left : null));
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!back) return;
    const row = list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(back.row)}"]`);
    row?.focus({ preventScroll: true });
    window.scrollTo({ top: back.top });
  }, [back]);
  return { back, list };
}

/** Up and Down step through the rows, Home and End go to the first and the last; Down leaves the search for them. */
export function stepRows(e: React.KeyboardEvent<HTMLElement>) {
  const step = { ArrowDown: 1, ArrowUp: -1, Home: -Infinity, End: Infinity }[e.key];
  if (!step || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const on = e.target as HTMLElement;
  const typing = on instanceof HTMLInputElement;
  if (typing ? e.key !== "ArrowDown" : !on.matches("[data-row]")) return;
  const rows = [...e.currentTarget.querySelectorAll<HTMLElement>("button[data-row]")];
  const to = rows[typing ? 0 : Math.min(Math.max(rows.indexOf(on) + step, 0), rows.length - 1)];
  if (!to) return;
  e.preventDefault();
  to.focus();
}
