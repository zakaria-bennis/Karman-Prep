"use client";
import {
  createContext,
  createElement,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { QuizLayout } from "@/lib/quiz/first-layout";
import "./first-layout.css";
import "./phone.css";
import "./wide.css";

export type { QuizLayout } from "@/lib/quiz/first-layout";

/** Breakpoints by available width, not device name (spec: Device layouts). A tablet held sideways
 *  is wide, so it gets the two panes side by side like a computer (founder, 2026-11-26). */
export function layoutForWidth(width: number, height = 0): QuizLayout {
  if (width < 700) return "compact";
  if (width >= 1100 || (width >= 960 && width > height)) return "wide";
  return "medium";
}

/** The layout of a page drawn on the server, where no screen can be measured: what the browser said it runs on
 *  (src/lib/quiz/first-layout.ts). */
const First = createContext<QuizLayout>("wide");
export const FirstLayout = ({ layout, children }: { layout: QuizLayout; children: ReactNode }) =>
  createElement(First.Provider, { value: layout }, children);

function subscribe(callback: () => void) {
  window.addEventListener("resize", callback);
  return () => window.removeEventListener("resize", callback);
}

export function useQuizLayout(): QuizLayout {
  const first = useContext(First);
  return useSyncExternalStore(
    subscribe,
    () => layoutForWidth(window.innerWidth, window.innerHeight),
    () => first
  );
}

const never = () => () => undefined;
/** The page is still the server's: its layout is a guess until the screen is measured, and first-layout.css keeps
 *  a wrong one out of sight. */
export const useUnmeasured = (): boolean =>
  useSyncExternalStore(
    never,
    () => false,
    () => true
  );
