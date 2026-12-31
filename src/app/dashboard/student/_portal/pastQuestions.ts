"use client";
// The words of the past questions a screen draws. The portal is sent the student's answers without them
// (lib/portal/mistakes.ts, `light`); the Mistake Log and the question picker in Chat ask for the ones they are
// about to show, a few dozen at a time, before any is opened. Each is read once and kept while the page is open.
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { actionPastQuestions } from "@/lib/portal/sittings-actions";
import { isWhole, WORDS_AT_ONCE, type Asked, type Listed, type Words } from "./mistakeLogData";
import { usePortalData } from "./portalData";

type Store = {
  /** Whose they are: an admin's preview can go from one student to another on the same page. */
  viewer: string;
  words: Map<string, Words>;
  /** On their way, or not read ("failed"). */
  state: Map<string, "asked" | "failed">;
};
let store: Store = { viewer: "", words: new Map(), state: new Map() };
let version = 0;
const watching = new Set<() => void>();
const changed = () => {
  version++;
  watching.forEach((tell) => tell());
};
const watch = (tell: () => void) => {
  watching.add(tell);
  return () => void watching.delete(tell);
};

/** How many come first, alone: on a slow phone the rest would hold them up. */
const FIRST = 5;

async function bring(viewer: string, ids: string[]): Promise<void> {
  if (store.viewer !== viewer) store = { viewer, words: new Map(), state: new Map() };
  const mine = store;
  let wanted = ids;
  for (let most = Math.min(FIRST, WORDS_AT_ONCE); ; most = WORDS_AT_ONCE) {
    // only what is asked for now is marked: a question pressed in the meantime does not wait for its turn here
    wanted = wanted.filter((id) => !mine.words.has(id) && mine.state.get(id) !== "asked");
    const some = wanted.slice(0, most);
    if (!some.length || store !== mine) return;
    wanted = wanted.slice(most);
    for (const id of some) mine.state.set(id, "asked");
    changed();
    // offline, or a page from before a new version of the site: not read
    const got = await actionPastQuestions(some).catch(() => null);
    for (const id of some) {
      const words = got?.[id];
      if (words) {
        mine.words.set(id, words);
        mine.state.delete(id);
      } else mine.state.set(id, "failed");
    }
    changed();
  }
}

/** `wanted` are read ahead, the first of them first, and `open` too, again if it was not read before. */
export function usePastQuestions(
  wanted: readonly Listed[],
  open?: Listed
): {
  /** The answer with its question's words, once they are here. */
  whole: (q: Listed) => Asked | null;
  failed: (q: Listed) => boolean;
  retry: (q: Listed) => void;
} {
  const viewer = usePortalData()?.viewer ?? "";
  useSyncExternalStore(
    watch,
    () => version,
    () => 0
  );
  const missing = [...new Set(wanted.filter((q) => !isWhole(q)).map((q) => q.id))].join(" ");
  const opened = open && !isWhole(open) ? open.id : "";
  useEffect(() => {
    if (opened) void bring(viewer, [opened]);
  }, [viewer, opened]);
  useEffect(() => {
    const ids = missing.split(" ").filter((id) => id && store.state.get(id) !== "failed");
    if (ids.length) void bring(viewer, ids);
  }, [viewer, missing]);
  const mine = store.viewer === viewer ? store : null;
  return {
    whole: (q) => {
      if (isWhole(q)) return q;
      const words = mine?.words.get(q.id);
      return words ? { ...q, ...words } : null;
    },
    failed: (q) => mine?.state.get(q.id) === "failed",
    retry: useCallback((q) => void bring(viewer, [q.id]), [viewer]),
  };
}
