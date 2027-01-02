"use client";

// Words typed and not saved yet. Opening another page took them away without a word, so this tab keeps them, and they
// stand in the field again when he comes back. Saving them, or putting the field back as it was, lets go of them.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const PLACE = "karman-admin-draft:";
const FROM = "from:";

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
  const [typed, setTyped] = useState<string | null>(null);
  // what was saved when he began to type: by the time he comes back somebody may have saved something else
  const [from, setFrom] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const before = kept(key);
    setTyped(before);
    setFrom(before === null ? null : kept(FROM + key));
    if (before === null) return;
    const fold = field.current?.closest("details");
    if (fold) fold.open = true;
  }, [key]);
  const change = useCallback(
    (next: string) => {
      const same = next === saved;
      setTyped(same ? null : next);
      store(key, same ? null : next);
      if (same === (from === null)) return;
      setFrom(same ? null : saved);
      store(FROM + key, same ? null : saved);
    },
    [key, saved, from]
  );
  const forget = useCallback(() => {
    setFrom(null);
    store(key, null);
    store(FROM + key, null);
  }, [key]);
  /** They are saved: nothing is kept for the next visit. */
  const letGo = forget;
  /** They are sent: the field is empty too. */
  const empty = useCallback(() => {
    setTyped("");
    forget();
  }, [forget]);
  /** The field holds again what it held before he typed. */
  const reset = useCallback(() => {
    setTyped(null);
    forget();
  }, [forget]);
  return {
    words: typed ?? saved,
    typed: typed !== null,
    /** What the field held when he began: a save is measured against it (src/lib/admin/changed.ts). */
    was: from ?? saved,
    change,
    letGo,
    empty,
    reset,
    field,
  };
}

/** The same for a form of several fields. Only the fields he changed are kept, so what somebody else saved in the
 *  others meanwhile shows when he comes back. */
export function useFormDraft<T extends Record<string, unknown>>(key: string, blank: T) {
  const { words, typed, change, reset, letGo } = useDraft(key, "{}");
  const changed = useMemo(() => JSON.parse(words) as Partial<T>, [words]);
  const form: T = { ...blank, ...changed };
  const put = (next: Partial<T>) => {
    const all = { ...changed, ...next };
    for (const field of Object.keys(all))
      if (JSON.stringify(all[field]) === JSON.stringify(blank[field])) delete all[field];
    change(JSON.stringify(all));
  };
  return { form, put, typed, reset, letGo };
}
