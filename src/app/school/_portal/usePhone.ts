"use client";
// Whether the window is a phone's, as the style sheets count it (699 and under): what a style alone cannot say, such
// as how a sheet comes up. False on the server and wherever the browser cannot tell.
import { useSyncExternalStore } from "react";

const ASK = "(max-width: 699px)";
const media = () => (typeof window.matchMedia === "function" ? window.matchMedia(ASK) : null);

const watch = (changed: () => void) => {
  const m = media();
  m?.addEventListener?.("change", changed);
  return () => m?.removeEventListener?.("change", changed);
};

export const usePhone = (): boolean =>
  useSyncExternalStore(
    watch,
    () => media()?.matches ?? false,
    () => false
  );
