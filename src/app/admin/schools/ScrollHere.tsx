"use client";

// Brings the row someone opened from the search into view: on a phone it can be far down the list.
import { useEffect, useRef, type ReactNode } from "react";

export function ScrollHere({ children }: { children: ReactNode }) {
  const at = useRef<HTMLSpanElement>(null);
  useEffect(() => at.current?.scrollIntoView({ block: "center" }), []);
  return <span ref={at}>{children}</span>;
}
