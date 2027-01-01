"use client";
// Whether a school or an outside tutor gives the student Karman, who is then sold nothing (founder, 2026-12-30 and
// 2026-12-31): read once on the server by the layout of every quiz and exam page outside the portal
// (app/learn/layout.tsx).
import { createContext, useContext, type ReactNode } from "react";
import type { Giver } from "@/lib/portal/locks";

const By = createContext<Giver | null>(null);

export function GivenBy({ who, children }: { who: Giver | null; children: ReactNode }) {
  return <By.Provider value={who}>{children}</By.Provider>;
}

export const useGiver = (): Giver | null => useContext(By);
