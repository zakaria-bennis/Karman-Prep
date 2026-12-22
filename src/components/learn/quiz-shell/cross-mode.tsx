"use client";
// Cross-out on a phone (founder, 2026-12-20): one switch beside the bookmark instead of a button in
// every answer, so the answers keep their whole width. With it on, a tap on an answer crosses it out
// (or brings it back) instead of picking it; a tap on the switch turns it off. On a wider screen
// each answer keeps its own cross-out button and the switch is not shown.
import { createContext, useContext } from "react";

export type CrossMode = { on: boolean; toggle(): void };

export const CrossModeContext = createContext<CrossMode | null>(null);

export function useCrossMode(): CrossMode | null {
  return useContext(CrossModeContext);
}
