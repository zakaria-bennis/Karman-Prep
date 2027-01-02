"use client";
// A few choices side by side, the chosen one on glass: the pages of a list, or one of a few answers. On a phone
// they keep to one line that slides under the finger, and the chosen one is brought into sight.
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import ui from "./admin.module.css";

const CHOSEN = '[aria-current="page"], [aria-pressed="true"]';

/** Where a strip holds more than fits, the chosen one is brought to its middle: only when another one is chosen, so a
 *  strip he slid himself stays where he left it. */
export function useChosenInSight<T extends HTMLElement>(): RefObject<T> {
  const box = useRef<T>(null) as RefObject<T>;
  const last = useRef<Element | null>(null);
  useEffect(() => {
    const strip = box.current;
    const on = strip?.querySelector<HTMLElement>(CHOSEN) ?? null;
    if (!strip || !on || on === last.current) return;
    last.current = on;
    if (strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollLeft = on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2;
  });
  return box;
}

export function Seg({
  label,
  labelledBy,
  group = false,
  children,
}: {
  label?: string;
  labelledBy?: string;
  /** Answers to one question (buttons), not pages (links). */
  group?: boolean;
  children: ReactNode;
}) {
  const box = useChosenInSight<HTMLElement>();
  const Tag = group ? "div" : "nav";
  return (
    <Tag
      ref={box as never}
      className={ui.seg}
      role={group ? "group" : undefined}
      aria-label={label}
      aria-labelledby={labelledBy}
    >
      {children}
    </Tag>
  );
}
