"use client";

import { useSyncExternalStore } from "react";
import { MOTION_EVENT, prefersStill } from "@/lib/painting/motion";

const listen = (changed: () => void) => {
  window.addEventListener(MOTION_EVENT, changed);
  return () => window.removeEventListener(MOTION_EVENT, changed);
};

/** Still when the device asks for less motion or the person chose Reduce motion, and it follows both while the page
 *  is open. */
export function useStill(): boolean {
  return useSyncExternalStore(listen, prefersStill, () => false);
}
