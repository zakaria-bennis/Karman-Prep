"use client";

// The card lies over the end of the explanation. This says how tall it is, as --card-room on what holds the
// quiz, and review.module.css (.under) gives the explanation's own scroller that much more to scroll: its last
// line can always be brought up over the card, whatever the card holds just then.
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

/** Between the card and the last line: the scroller fades its last 30px. */
const CLEAR = 40;

export function useRoom(): [CSSProperties, (card: HTMLElement | null) => void] {
  const [tall, setTall] = useState(0);
  const watch = useRef<ResizeObserver | null>(null);
  const here = useCallback((card: HTMLElement | null) => {
    watch.current?.disconnect();
    watch.current = null;
    // between two cards the room stays as it was
    if (!card) return;
    const read = () => setTall(card.offsetHeight);
    read();
    if (typeof ResizeObserver === "undefined") return;
    watch.current = new ResizeObserver(read);
    watch.current.observe(card);
  }, []);
  useEffect(() => () => watch.current?.disconnect(), []);
  return [{ "--card-room": `${tall ? tall + CLEAR : 0}px` } as CSSProperties, here];
}
