// Pressing a tab in the menu while something is open over its first screen goes back to that screen: a subject's
// skills in the Library (LibraryHero.tsx), the 3D cards in Rewards (Rewards.tsx).
import { useEffect } from "react";
import type { Page } from "./plans";

const heard = new Map<Page, Set<() => void>>();
export const tabHome = (tab: Page) => heard.get(tab)?.forEach((l) => l());

export function useTabHome(tab: Page, back: () => void) {
  useEffect(() => {
    const here = heard.get(tab) ?? new Set();
    heard.set(tab, here.add(back));
    return () => void here.delete(back);
  });
}
