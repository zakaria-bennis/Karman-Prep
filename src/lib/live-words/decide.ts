// What "Put live" does with one note, decided without the database (the actions read and write;
// this decides), so every refusal is tested on its own.
import type { ParsedCopy } from "@/lib/marketing/site-copy-format";
import {
  ALSO_DRAWS_LIVE,
  LIVE_PAGES,
  REASONS,
  findSlot,
  isCurrent,
  squash,
  wordsLock,
  type LiveChange,
  type Slot,
} from "./slots";

/** The Page Studio's contract for the Put live and Undo buttons. */
export type LiveWordsResult =
  | { status: "ok"; overrideId: string }
  | { status: "locked"; reason: string }
  | { status: "out_of_date"; reason: string };

export interface NoteForWords {
  kind: string;
  pagePath: string;
  oldText: string | null;
  newText: string | null;
}

/** A note of the kind that changes words ("words"; "copy" is the same kind's first name). */
export const isWordsNote = (kind: string) => kind === "words" || kind === "copy";

/** Live changes whose written words changed in the code since: the code wins, they are out of date. */
export const staleChanges = (live: readonly LiveChange[], written: ParsedCopy) =>
  live.filter((c) => !isCurrent(c, written.sections[c.section] ?? {}));

export type Plan =
  | { status: "go"; slot: Slot; newText: string; replacedText: string; codeText: string }
  | Exclude<LiveWordsResult, { status: "ok" }>;

/** What to put live for a note, or why not. `live` holds only changes that are still current. */
export function planPutLive(
  note: NoteForWords,
  live: readonly LiveChange[],
  written: ParsedCopy,
  marked: ParsedCopy,
  stale: readonly LiveChange[] = []
): Plan {
  if (!isWordsNote(note.kind))
    return { status: "locked", reason: "Only a change of words can go live." };
  if (note.oldText === null || note.newText === null)
    return { status: "locked", reason: "This note has no new words to put live." };
  const found = findSlot(note.pagePath, note.oldText, written, marked, live);
  if (!found.ok) {
    // The note was made over words the page no longer shows: another change went live there since,
    // or the change it saw was made out of date by the code.
    const was = squash(note.oldText);
    const moved =
      found.reason === REASONS.notInCopy &&
      [...live, ...stale].some((c) => squash(c.codeText) === was || squash(c.newText) === was);
    return moved
      ? { status: "out_of_date", reason: REASONS.outOfDate }
      : { status: "locked", reason: found.reason };
  }
  const bad = wordsLock(note.newText, found.written, found.current);
  if (bad) return { status: "locked", reason: bad };
  return {
    status: "go",
    slot: found.slot,
    newText: squash(note.newText),
    replacedText: found.current,
    codeText: found.written,
  };
}

/** Every page that draws a section, so it can be refreshed after a change. */
export function pagesShowing(section: number): string[] {
  const pages = Object.entries(LIVE_PAGES)
    .filter(([, p]) => p.shown.includes(section))
    .map(([path]) => path);
  const also = Object.entries(ALSO_DRAWS_LIVE)
    .filter(([, s]) => s.includes(section))
    .map(([path]) => path);
  return [...pages, ...also];
}
