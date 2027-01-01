"use client";

// What every studio panel does for the keyboard: it opens with the keyboard on it, Escape closes it, and closed, the
// keyboard is back on the button that opened it.
import { useEffect, useRef } from "react";

export function usePanel(onClose: () => void) {
  const panel = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    const from = document.activeElement;
    el.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // a reply he has begun is not lost to a stray key
      if (e.target instanceof HTMLTextAreaElement && e.target.value.trim()) return;
      e.stopPropagation();
      close.current();
    };
    el.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("keydown", onKey);
      const now = document.activeElement;
      if (now && now !== document.body && !el.contains(now)) return;
      if (from instanceof HTMLElement && from.isConnected) from.focus({ preventScroll: true });
    };
  }, []);
  return panel;
}
