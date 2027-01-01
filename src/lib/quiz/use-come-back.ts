"use client";
import { useEffect, useRef } from "react";

/** Coming back to the page looks again, at most this often. */
const AGAIN_MS = 3_000;

/** Two devices in one timed section: what the other one did is fetched as the student comes back to this one.
 *  Returns the same look, for the host's own moments ("Check your work" opens: no question is shown as empty that
 *  is not). */
export function useComeBack(look: () => Promise<unknown>): () => void {
  const last = useRef(0);
  const now = useRef(look);
  useEffect(() => {
    now.current = look;
  });
  const go = useRef(() => {
    if (Date.now() - last.current < AGAIN_MS) return;
    last.current = Date.now();
    void now.current().catch(() => undefined);
  });
  useEffect(() => {
    const back = () => !document.hidden && go.current();
    window.addEventListener("focus", back);
    document.addEventListener("visibilitychange", back);
    return () => {
      window.removeEventListener("focus", back);
      document.removeEventListener("visibilitychange", back);
    };
  }, []);
  return go.current;
}
