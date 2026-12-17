// The live words for the page being drawn, held for one request so site-copy.ts's section() (which
// is synchronous and called by about fifty files) can lay them over the written words.
//
// How they get here: a page that may show live words awaits liveWords() (./load.ts) before it draws
// anything; that puts the request's snapshot in this holder. Every component under the page draws
// after that, so each section() call in the same request sees it. React's cache() scopes the holder
// to one server request: nothing leaks between visitors. Outside a server render (a client
// component, a route handler, a test) cache() keeps nothing, the holder is always empty, and the
// written words show: the safe side.
import { cache } from "react";
import type { CopySection } from "@/lib/marketing/site-copy-format";
import { applyLive, type LiveChange } from "./slots";

export interface LiveSnapshot {
  /** Live changes by section number. */
  bySection: ReadonlyMap<number, readonly LiveChange[]>;
}

export const EMPTY_SNAPSHOT: LiveSnapshot = { bySection: new Map() };

const holder = cache((): { snapshot: LiveSnapshot | null; merged: Map<number, CopySection> } => ({
  snapshot: null,
  merged: new Map(),
}));

/** Called by liveWords() once the snapshot is read. */
export function holdLiveWords(snapshot: LiveSnapshot): void {
  const h = holder();
  h.snapshot = snapshot;
  h.merged.clear();
}

/** One section's words for this request: the written words, with any live change laid over them.
 *  Never throws: anything unexpected gives the written words. */
export function withLiveWords(n: number, written: CopySection): CopySection {
  try {
    const h = holder();
    const changes = h.snapshot?.bySection.get(n);
    if (!changes?.length) return written;
    let out = h.merged.get(n);
    if (!out) {
      out = applyLive(written, changes);
      h.merged.set(n, out);
    }
    return out;
  } catch {
    return written;
  }
}
