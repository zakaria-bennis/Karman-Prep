"use client";

// One press does one thing. The second tap of a double tap comes after the first has changed the page, so it used
// to press whatever had just come up under the finger: a button in the box that opened, or the veil that closes
// it again. Put on the portal itself (Shell.tsx), so it holds for every page and every box.
import { useRef, type MouseEvent } from "react";

/** Two presses this close together, in time (ms) and in place (px), are one double press. */
const SOON = 500;
const NEAR = 24;

/** Drops a press that follows another at the same spot and lands on something else. The same button pressed
 *  twice is the button's own affair, and a press from the keyboard (detail 0) is never one of these. */
export function useOnePress() {
  const last = useRef<{ on: Element; x: number; y: number; at: number } | null>(null);
  return (e: MouseEvent<HTMLElement>) => {
    if (e.detail === 0) return;
    const target = e.target as Element;
    const on = target.closest("button, a, label, input, select, textarea, summary") ?? target;
    const was = last.current;
    // when the finger came down, not when it is heard: on a slow phone the box is drawn in between
    const at = e.timeStamp;
    const again =
      was &&
      at - was.at < SOON &&
      Math.hypot(e.clientX - was.x, e.clientY - was.y) < NEAR &&
      was.on !== on;
    if (again) {
      e.preventDefault();
      e.stopPropagation();
      // a third tap in the same burst is dropped too
      was.at = at;
    } else last.current = { on, x: e.clientX, y: e.clientY, at };
  };
}
