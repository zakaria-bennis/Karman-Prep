"use client";
// Whose activity is on screen, so that this tab keeps it for them across a reload (resume.ts). In the portal it is
// the student the portal's data came for. The exam pages stand outside the portal and have none of that data, so the
// server hands them the student's id here.
import { createContext, useContext, type ReactNode } from "react";
import { usePortalData } from "../portalData";

const Who = createContext<string | undefined>(undefined);

export function PlayViewer({ who, children }: { who?: string | null; children: ReactNode }) {
  return <Who.Provider value={who ?? undefined}>{children}</Who.Provider>;
}

export function usePlayViewer(): string | undefined {
  const own = useContext(Who);
  return usePortalData()?.viewer ?? own;
}
