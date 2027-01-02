"use client";

import { useEffect } from "react";

/** Presses this close together are one burst: a button pressed two or three times to be sure. */
const BURST_MS = 500;
/** A finger that taps again lands about where it did. */
const SAME_SPOT_PX = 48;

type Burst = { at: number; x: number; y: number; inQuiz: boolean };
let burst: Burst | null = null;
/** When a quiz last came on screen. A slow device takes longer than a burst to draw it, and the press of a
 *  student who is still waiting for Start to do something lands on an answer. */
let opened = -Infinity;

const inQuiz = (target: EventTarget | null) =>
  target instanceof Element && !!target.closest("[data-quiz-shell]");

function pressed(e: PointerEvent) {
  const again =
    burst &&
    (e.timeStamp - burst.at < BURST_MS || (!burst.inQuiz && e.timeStamp - opened < BURST_MS)) &&
    Math.hypot(e.clientX - burst.x, e.clientY - burst.y) < SAME_SPOT_PX;
  // what a burst began on holds for all of it
  burst = {
    at: e.timeStamp,
    x: e.clientX,
    y: e.clientY,
    inQuiz: again ? burst!.inQuiz : inQuiz(e.target),
  };
}

/** The press that opened the quiz is over once it was pressed again elsewhere, or after a moment. */
function clicked(e: MouseEvent) {
  // a click of the keyboard's or a screen reader's has no press before it
  if (!e.detail || !burst || burst.inQuiz || !inQuiz(e.target)) return;
  if (e.timeStamp - burst.at > BURST_MS) return;
  e.preventDefault();
  e.stopPropagation();
}

// heard from before the quiz is there: the first press of the burst is the one that opens it
if (typeof window !== "undefined") window.addEventListener("pointerdown", pressed, true);

/**
 * Start pressed two or three times to be sure: the quiz opens under the finger, and the last press once
 * picked an answer the student never chose. A press that belongs to a burst begun outside the quiz does
 * nothing in it.
 */
export function useStrayPress() {
  useEffect(() => {
    opened = performance.now();
    window.addEventListener("click", clicked, true);
    return () => window.removeEventListener("click", clicked, true);
  }, []);
}
