"use client";
// Whether the student sits in a school's class, who is sold nothing (founder, 2026-12-30): read once on the server
// by the layout of every quiz and exam page outside the portal (app/learn/layout.tsx).
import { createContext, useContext, type ReactNode } from "react";

const School = createContext(false);

export function InSchool({ on, children }: { on: boolean; children: ReactNode }) {
  return <School.Provider value={on}>{children}</School.Provider>;
}

export const useInSchool = (): boolean => useContext(School);
