"use client";

import { useState, useSyncExternalStore } from "react";
import { MOTION_EVENT, stillChosen } from "@/lib/painting/motion";

// the choice changes here (MOTION_EVENT) or in another tab (storage)
const listen = (changed: () => void) => {
  window.addEventListener(MOTION_EVENT, changed);
  window.addEventListener("storage", changed);
  return () => {
    window.removeEventListener(MOTION_EVENT, changed);
    window.removeEventListener("storage", changed);
  };
};

/** What the device asks for, read once, as framer-motion's useReducedMotion reads it. Read here, so a page that only
 *  needs the answer does not bring that whole library. */
const deviceAsks = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion)").matches;

/** Still when the device asks for less motion or the student chose Reduce motion in Settings. */
export function useStill(): boolean {
  const [device] = useState(deviceAsks);
  const chosen = useSyncExternalStore(listen, stillChosen, () => false);
  return device || chosen;
}
