"use client";
// 3D or 2D cards: the student's own choice, kept on this device.
import { useCallback, useSyncExternalStore } from "react";

export type View = "3D" | "2D";
const KEY = "karman-cards-view";
const heard = new Set<() => void>();
let chosen: View | null = null;

const read = (): View => {
  if (chosen) return chosen;
  try {
    return localStorage.getItem(KEY) === "2D" ? "2D" : "3D";
  } catch {
    return "3D";
  }
};
const listen = (changed: () => void) => {
  heard.add(changed);
  return () => void heard.delete(changed);
};

const SHORT = "(max-height: 480px)";
const onShort = (changed: () => void) => {
  const m = window.matchMedia?.(SHORT);
  m?.addEventListener("change", changed);
  return () => m?.removeEventListener("change", changed);
};
/** The screen is too low for the ring, as a phone on its side is. */
export const useShort = () =>
  useSyncExternalStore(
    onShort,
    () => window.matchMedia?.(SHORT).matches ?? false,
    () => false
  );

export function useView(): [View, (view: View) => void] {
  const view = useSyncExternalStore(listen, read, () => "3D" as const);
  const set = useCallback((to: View) => {
    chosen = to;
    try {
      localStorage.setItem(KEY, to);
    } catch {
      /* storage blocked: the choice lasts for this page only */
    }
    heard.forEach((h) => h());
  }, []);
  return [view, set];
}
