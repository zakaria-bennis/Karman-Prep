"use client";

// The browser's own Back (the phone's swipe, the Android button) goes to the question before, as the arrow on
// the page does. The plan-finder is one page, so Back used to leave all of it from the third question.
//
// While there is a question to go back to, one entry of ours stands on top of the browser's history; Back takes
// that entry off, and the flow moves one question back instead. On the opening nothing of ours is in the way.
import { useEffect, useRef } from "react";

const MARK = "karmanFinder";
const marked = () => Boolean((window.history.state as Record<string, unknown> | null)?.[MARK]);

/** Closes what stands open over the page. */
let over: (() => void) | null = null;

export function useBackKey({
  ready,
  depth,
  onBack,
}: {
  /** The answers kept in this tab are back on the page. */
  ready: boolean;
  /** How far in the flow is: 0 where Back should leave it. */
  depth: number;
  onBack: () => void;
}) {
  const held = useRef(false);
  const now = useRef({ depth, onBack });
  useEffect(() => {
    now.current = { depth, onBack };
  });
  useEffect(() => {
    if (!ready) return;
    held.current ||= marked();
    if (depth === 0 || held.current) return;
    window.history.pushState({ [MARK]: true }, "");
    held.current = true;
  }, [ready, depth]);
  useEffect(() => {
    const popped = () => {
      // forward onto our entry again: it is held once more, and the page stays as it is
      if (!held.current) return void (held.current = marked());
      // our entry is put back for the next press
      if (over) {
        window.history.pushState({ [MARK]: true }, "");
        return over();
      }
      held.current = false;
      if (now.current.depth === 0) window.history.back();
      else now.current.onBack();
    };
    window.addEventListener("popstate", popped);
    return () => window.removeEventListener("popstate", popped);
  }, []);
}

/** The browser's Back closes what stands open over the last screen, and the question before stays where it is. */
export function useBackCloses(open: boolean, close: () => void) {
  const shut = useRef(close);
  useEffect(() => {
    shut.current = close;
  });
  useEffect(() => {
    if (!open) return;
    over = () => shut.current();
    return () => void (over = null);
  }, [open]);
}
