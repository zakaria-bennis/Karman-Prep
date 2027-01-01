"use client";

// Where the studio stands in its list. That is the page that was asked for last, not the one the frame ended on: some
// pages send a signed-in person elsewhere, and Next goes on from the page asked for all the same. Once he has pressed
// something in the frame himself, he is where that took him.
import { useCallback, useRef, useState } from "react";
import type { StudioPage } from "@/lib/page-studio/inventory";

export function usePlace(pages: readonly StudioPage[]) {
  const [at, setAt] = useState<string | null>(null);
  const now = useRef<string | null>(null);
  const touched = useRef(false);

  const asked = useCallback((id: string) => {
    now.current = id;
    touched.current = false;
    setAt(id);
  }, []);
  const touch = useCallback(() => {
    touched.current = true;
  }, []);
  const landed = useCallback((id: string) => {
    if (!touched.current) return;
    now.current = id;
    setAt(id);
  }, []);
  /** The next page of the list, or the one before. Where he is not in the list, it starts at its first. */
  const beside = useCallback(
    (step: 1 | -1): StudioPage => {
      const i = pages.findIndex((p) => p.id === now.current);
      return i < 0 ? pages[0] : pages[(i + step + pages.length) % pages.length];
    },
    [pages]
  );
  return { at, asked, touch, landed, beside };
}
