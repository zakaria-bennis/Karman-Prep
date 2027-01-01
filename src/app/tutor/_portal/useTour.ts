"use client";
// Where the first-visit tour (Tour.tsx) is. What opens in it is a step of the browser's Back, as on Homework
// (useAssignOpen.ts): from the homework to the list of students on a phone, from there to the class, and from the
// first step out of the tour, to the page it was started from. Account still offers it then.
import { useCallback, useRef, useState } from "react";
import { openHere, useBackSteps } from "@/app/dashboard/student/_portal/backSteps";
import { useWide } from "@/app/dashboard/student/_portal/folders/useWide";
import type { Detail } from "./useAssignOpen";

export type Tour = "welcome" | "run" | "last" | null;
/** How far the tour's practice class is open. */
export interface TourPlace {
  /** The class itself. An outside tutor's tour has none. */
  opened: boolean;
  open: (opened: boolean) => void;
  detail: Detail;
  /** On a phone: the list or the homework, never both. */
  narrow: boolean;
}

/** What is ticked in the tour is not kept once it is left. */
const keep = () => {};

const OWNER = "tour";

export function useTour(first: Tour) {
  const narrow = !useWide();
  const [tour, setTour] = useState(first);
  const [opened, open] = useState(false);
  const [on, set] = useState(false);
  useBackSteps({
    owner: OWNER,
    on: true,
    open:
      tour === "run"
        ? ["tour", ...(opened ? ["class"] : []), ...(narrow && on ? ["homework"] : [])]
        : [],
    show: (now) => {
      setTour((was) => (now.length ? "run" : was === "run" ? null : was));
      open(now.includes("class"));
      if (narrow) set(now.includes("homework"));
    },
  });
  const next = useRef<(() => void) | null>(null);
  /** Goes back over the tour's steps and then does this, so that Back from the page it opens never comes to them.
   *  False when there are none. */
  const leave = useCallback((then: () => void) => {
    const steps = openHere(OWNER).length;
    if (!steps) return false;
    // pressed twice, it goes back once
    if (!next.current) {
      const left = () => {
        if (openHere(OWNER).length) return; // another step back, on the way
        window.removeEventListener("popstate", left);
        const then = next.current;
        next.current = null;
        then?.();
      };
      window.addEventListener("popstate", left);
      window.history.go(-steps);
    }
    next.current = then;
    return true;
  }, []);
  const place: TourPlace = { opened, open, detail: { on, set, keep }, narrow };
  return {
    tour,
    setTour,
    place,
    leave,
    start: () => {
      open(false);
      set(false);
      setTour("run");
    },
  };
}
