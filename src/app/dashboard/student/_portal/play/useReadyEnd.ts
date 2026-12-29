"use client";
import { useEffect } from "react";
import { readyStage } from "./intro/singularityStage";

/** A moment for the question to settle first. */
const SETTLE_MS = 900;

/** Makes the transition into the ending ready while the student is on the last question (`near`), so that nothing
 *  has to be built as the last button is pressed. */
export function useReadyEnd(near: boolean) {
  useEffect(() => {
    if (!near) return;
    let drop: (() => void) | undefined;
    const timer = window.setTimeout(() => (drop = readyStage()), SETTLE_MS);
    return () => {
      window.clearTimeout(timer);
      drop?.();
    };
  }, [near]);
}
