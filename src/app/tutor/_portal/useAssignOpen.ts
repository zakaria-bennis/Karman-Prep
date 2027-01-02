"use client";
// Assign opens in the place of the page it is pressed on (Homework, a class, a student), at the same address. It is a
// step of the browser's Back there, and so is the homework after the list of students on a phone: Back goes from the
// homework to the list, with the ticks kept, and from the list to the page. Opened on one student it starts at their
// homework, and Back goes from there to the page. What was chosen is there again when it is come back to.
import { useCallback, useState, useSyncExternalStore } from "react";
import { useBackSteps } from "@/app/dashboard/student/_portal/backSteps";
import type { MistakeChoice } from "./AssignMistakes";

/** As wide as assign.module.css shows one of the two at a time. */
const NARROW = "(max-width: 959px)";
const has = () => typeof matchMedia === "function";
function listen(tell: () => void) {
  if (!has()) return () => undefined;
  const m = matchMedia(NARROW);
  m.addEventListener("change", tell);
  return () => m.removeEventListener("change", tell);
}

/** What is chosen in Assign and not sent yet. */
export type Draft = {
  who: string[];
  skills: string[];
  examOn: boolean;
  exam: number | null;
  mistakes: MistakeChoice;
  when: "next" | "three" | "week" | null;
};
/** Whether a phone shows the homework, and not the list of students; and what was chosen there, which is kept. */
export type Detail = {
  on: boolean;
  set: (on: boolean) => void;
  draft?: Draft;
  keep: (draft: Draft) => void;
};

/** `what` Assign was opened with. `straight`: on one student, whose homework comes before the list on a phone. */
type Opened<T> = { what: T; straight: boolean; draft?: Draft };
/** The last one on each page, while the portal is open: Forward, and Back from another page, open it as it was left. */
const held = new Map<string, Opened<unknown>>();

/** `asked`: what Assign was opened with, null while it is closed. `owner`: the page, and whose it is. Called where
 *  the page is at once, not once it has been read: the step is read as the page comes. */
export function useAssignOpen<T>(owner: string, none: T) {
  const narrow = useSyncExternalStore(
    listen,
    () => has() && matchMedia(NARROW).matches,
    () => false
  );
  const [opened, setOpened] = useState<Opened<T> | null>(null);
  const [on, set] = useState(false);
  const start = (what: T, straight: boolean) => {
    const now = { what, straight };
    held.set(owner, now);
    return now;
  };
  const second = opened?.straight ? { step: "students", on: !on } : { step: "homework", on };
  useBackSteps({
    owner,
    on: true,
    open: opened === null ? [] : narrow && second.on ? ["assign", second.step] : ["assign"],
    show: ([assign, step]) => {
      if (!assign) return setOpened(null);
      const now = (held.get(owner) as Opened<T> | undefined) ?? start(none, false);
      setOpened(now);
      if (narrow) set(step ? step === "homework" : now.straight);
    },
  });
  const keep = useCallback(
    (draft: Draft) => {
      const now = held.get(owner);
      if (now) now.draft = draft;
    },
    [owner]
  );
  return {
    asked: opened && opened.what,
    detail: { on, set, draft: opened?.draft, keep } satisfies Detail,
    /** `detail`: a student is chosen already, so a phone goes on to their homework. */
    open: (what: T, detail = false) => {
      set(detail);
      setOpened(start(what, detail));
    },
    close: () => setOpened(null),
  };
}
