"use client";

// One student's page, read through the server action (which checks the tutor may see them).
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { StudentView } from "@/lib/tutor-portal/types";
import { actionStudentView } from "./actions";

export type ViewState =
  | { state: "loading" }
  | { state: "error"; error: string }
  | { state: "ready"; view: StudentView };

/** Made-up pages for the sample portal (src/app/dev/tutor-tour), by student. Null everywhere else. */
export const SampleViews = createContext<Readonly<Record<string, StudentView>> | null>(null);

export function useStudentView(clerkId: string): [ViewState, () => void] {
  const sample = useContext(SampleViews)?.[clerkId];
  const [got, setGot] = useState<ViewState>({ state: "loading" });
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (sample) return;
    let live = true;
    actionStudentView({ clerkId })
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
  }, [clerkId, round, sample]);
  const again = useCallback(() => setRound((n) => n + 1), []);
  return [sample ? { state: "ready", view: sample } : got, again];
}
