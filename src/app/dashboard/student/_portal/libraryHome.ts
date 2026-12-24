// Pressing Library in the menu while a subject's skills are open there goes back to its two halves (LibraryHero.tsx).
import { useEffect } from "react";

const heard = new Set<() => void>();
export const libraryHome = () => heard.forEach((l) => l());

export function useLibraryHome(back: () => void) {
  useEffect(() => {
    heard.add(back);
    return () => void heard.delete(back);
  });
}
