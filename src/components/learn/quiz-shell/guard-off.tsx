"use client";
// Whether the quiz guards this account against screenshots (use-guard.ts). The student portal's
// layout reads it on the server (src/lib/integrity/guard-off.ts) and sets it here; everywhere else
// the quiz is guarded as before.
import { createContext, useContext, type ReactNode } from "react";

const GuardOff = createContext(false);

export function QuizGuardOff({ off, children }: { off: boolean; children: ReactNode }) {
  return <GuardOff.Provider value={off}>{children}</GuardOff.Provider>;
}

export const useQuizGuardOff = (): boolean => useContext(GuardOff);
