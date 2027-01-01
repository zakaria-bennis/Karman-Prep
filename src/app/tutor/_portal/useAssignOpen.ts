"use client";
// Assign opens in the place of the page it is pressed on (Homework, a class, a student), at the same address. It is a
// step of the browser's Back there, and so is the homework after the list of students on a phone: Back goes from the
// homework to the list, with the ticks kept, and from the list to the page.
import { useRef, useState, useSyncExternalStore } from "react";
import { useBackSteps } from "@/app/dashboard/student/_portal/backSteps";

/** As wide as assign.module.css shows one of the two at a time. */
const NARROW = "(max-width: 959px)";
const has = () => typeof matchMedia === "function";
function listen(tell: () => void) {
  if (!has()) return () => undefined;
  const m = matchMedia(NARROW);
  m.addEventListener("change", tell);
  return () => m.removeEventListener("change", tell);
}

/** Whether a phone shows the homework, and not the list of students. */
export type Detail = { on: boolean; set: (on: boolean) => void };

/** `asked`: what Assign was opened with, null while it is closed. */
export function useAssignOpen<T>(owner: string, none: T) {
  const narrow = useSyncExternalStore(
    listen,
    () => has() && matchMedia(NARROW).matches,
    () => false
  );
  const [asked, setAsked] = useState<T | null>(null);
  const [on, set] = useState(false);
  const last = useRef(none);
  useBackSteps({
    owner,
    on: true,
    open: asked === null ? [] : narrow && on ? ["assign", "homework"] : ["assign"],
    show: ([assign, homework]) => {
      // forward opens it again as it was asked for
      setAsked(assign ? (now) => now ?? last.current : null);
      if (narrow) set(!!homework);
    },
  });
  return {
    asked,
    detail: { on, set } satisfies Detail,
    /** `detail`: a student is chosen already, so a phone goes on to their homework. */
    open: (what: T, detail = false) => {
      last.current = what;
      set(detail);
      setAsked(what);
    },
    close: () => setAsked(null),
  };
}
