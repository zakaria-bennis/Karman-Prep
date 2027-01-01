"use client";
// The two faces the plan cards bring when they open over the portal: Fraunces for the plan names, Young
// Serif for the rest. They are not preloaded. A preload goes to every page that could ever show the cards,
// so every portal, quiz and exam screen fetched both, 71 KB, ahead of its own first words (speed round,
// 2026-12-31). They are fetched at a quiet moment instead, before anyone can have opened the cards.
import localFont from "next/font/local";
import { useEffect } from "react";

export const fraunces = localFont({
  src: "../../app/fonts/web/fraunces-latin-wght-italic.woff2",
  weight: "100 900",
  style: "italic",
  variable: "--font-fraunces",
  display: "swap",
  preload: false,
});

export const youngSerif = localFont({
  src: "../../app/fonts/web/young-serif-latin-400-normal.woff2",
  weight: "400",
  variable: "--font-young-serif",
  display: "swap",
  preload: false,
});

/** Has both faces in the browser before the cards open. One that fails is fetched when it is drawn. */
export function fetchPlanFonts() {
  for (const { style } of [fraunces, youngSerif])
    document.fonts
      ?.load(`${style?.fontStyle ?? "normal"} 1em ${style?.fontFamily ?? "serif"}`)
      .catch(() => {});
}

/** The same, for a screen the cards can open over. */
export function usePlanFonts(wanted = true) {
  useEffect(() => {
    if (!wanted) return;
    if (typeof requestIdleCallback !== "function") {
      const later = setTimeout(fetchPlanFonts, 500);
      return () => clearTimeout(later);
    }
    const later = requestIdleCallback(fetchPlanFonts, { timeout: 2000 });
    return () => cancelIdleCallback(later);
  }, [wanted]);
}
