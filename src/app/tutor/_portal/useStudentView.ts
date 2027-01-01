"use client";

// One student's page, read through its own route (which checks the tutor may see them).
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { StudentView } from "@/lib/tutor-portal/types";
import { askStudent } from "./askStudent";

export type ViewState =
  | { state: "loading" }
  | { state: "error"; error: string }
  | { state: "ready"; view: StudentView };

/** Made-up pages for the sample portal (src/app/dev/tutor-tour), by student. Null everywhere else. */
export const SampleViews = createContext<Readonly<Record<string, StudentView>> | null>(null);

/** `words`: with the words of the questions they missed, for the page that goes through them. */
export function useStudentView(clerkId: string, words = false): [ViewState, () => void] {
  const sample = useContext(SampleViews)?.[clerkId];
  const [got, setGot] = useState<ViewState>({ state: "loading" });
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (sample) return;
    let live = true;
    askStudent(clerkId, words)
      .then(
        (r) =>
          live &&
          setGot(r.ok ? { state: "ready", view: r.value } : { state: "error", error: r.error })
      )
      .catch(
        () =>
          live &&
          setGot({
            state: "error",
            error: "This page didn't load. Check the connection and try again.",
          })
      );
    return () => {
      live = false;
    };
  }, [clerkId, words, round, sample]);
  const again = useCallback(() => {
    // one that didn't open loads again in sight; one that is open stays until the new one comes
    setGot((was) => (was.state === "error" ? { state: "loading" } : was));
    setRound((n) => n + 1);
  }, []);
  return [sample ? { state: "ready", view: sample } : got, again];
}
