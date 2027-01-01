"use client";

// Words typed and not saved yet. Opening another page took them away without a word, so this tab keeps them, and they
// stand in the field again when he comes back. Saving them, or putting the field back as it was, lets go of them.
import { useCallback, useEffect, useRef, useState } from "react";

const PLACE = "karman-admin-draft:";

/** A browser that keeps nothing (private mode, no room left) only loses the keeping. */
function store(key: string, words: string | null) {
  try {
    if (words === null) window.sessionStorage.removeItem(PLACE + key);
    else window.sessionStorage.setItem(PLACE + key, words);
  } catch {}
}
function kept(key: string): string | null {
  try {
    return window.sessionStorage.getItem(PLACE + key);
  } catch {
    return null;
  }
}

/** The words, and how to change them. `key` names whose they are; `saved` is what the field holds when nothing was
 *  typed. Put `field` on the field: a closed fold around words that came back opens, so they are seen. */
export function useDraft(key: string, saved = "") {
  const [words, setWords] = useState(saved);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const before = kept(key);
    if (before === null) return;
    setWords(before);
    const fold = field.current?.closest("details");
    if (fold) fold.open = true;
  }, [key]);
  const change = useCallback(
    (next: string) => {
      setWords(next);
      store(key, next === saved ? null : next);
    },
    [key, saved]
  );
  /** They are saved: nothing is kept for the next visit. */
  const letGo = useCallback(() => store(key, null), [key]);
  return { words, change, letGo, field };
}
