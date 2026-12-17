"use client";

// "Put live" on the helper screen (founder, 2026-12-17). A word change on one of the pages drawn at
// each visit (home, the SAT Program, private tutoring, pricing: LIVE_PAGES) can go live for every
// visitor at once, through putWordsLive and undoWords (../../live-words-actions.ts). On every other
// page the change is sent to Zakaria and shows with the next update; the screen says so before she
// types (liveHint), and shows no button there. Putting words live leaves the note's status alone.
import { useCallback, useState } from "react";
import { LIVE_PAGES, pagePath } from "@/lib/live-words/slots";
import { putWordsLive, undoWords } from "../../live-words-actions";
import type { LocalNote } from "./words";
import styles from "./helper.module.css";

export type ToastAction = { label: string; run: () => void };
type Say = (text: string, ok?: boolean, action?: ToastAction) => void;

/** Whether words on this page can go live (the page is drawn on every visit). */
export const livePage = (path: string | null | undefined) =>
  Boolean(path && LIVE_PAGES[pagePath(path)]);

/** The one sentence shown before she types, on the pages where words can't go live. */
export const NEXT_UPDATE =
  "Zakaria gets your new words. They show on the site with the next update.";

/** How long the screen waits for the page to show the new words after they go live. */
const SHOW_MS = 10_000;

interface Options {
  canPutLive: boolean;
  initialLive: Record<string, string>;
  say: Say;
  /** Opens the note's page, fresh from the server. */
  showPage: (note: LocalNote) => void;
  frameDoc: () => Document | null;
  /** Brings the changed words into view once the page shows them. */
  focus: (note: LocalNote) => void;
}

export function useLiveWords({ canPutLive, initialLive, say, showPage, frameDoc, focus }: Options) {
  const [live, setLive] = useState<Record<string, string>>(initialLive);
  const [busy, setBusy] = useState<string | null>(null);

  /** Waits (up to 10 seconds) for the reloaded page to show the words. */
  const waitFor = useCallback(
    async (words: string) => {
      const until = Date.now() + SHOW_MS;
      const want = words.replace(/\s+/g, " ").trim();
      while (Date.now() < until) {
        await new Promise((r) => setTimeout(r, 400));
        const d = frameDoc();
        if (d?.readyState === "complete" && d.body?.innerText.replace(/\s+/g, " ").includes(want))
          return true;
      }
      return false;
    },
    [frameDoc]
  );

  const takeOff = useCallback(
    async (note: LocalNote, quiet = false): Promise<boolean> => {
      const id = note.serverId ? live[note.serverId] : undefined;
      if (!id || !note.serverId) return true;
      setBusy(note.key);
      const res = await undoWords(id).catch(() => null);
      setBusy(null);
      if (!res) {
        say("That didn't undo. Check your internet.");
        return false;
      }
      if (res.status === "locked") {
        say(res.reason);
        return false;
      }
      const noteId = note.serverId;
      setLive((m) => {
        const copy = { ...m };
        delete copy[noteId];
        return copy;
      });
      if (!quiet) {
        showPage(note);
        say("Taken off the site. Visitors see the old words again.", true);
      }
      return true;
    },
    [live, say, showPage]
  );

  const putLive = useCallback(
    async (note: LocalNote) => {
      if (!note.serverId) return;
      setBusy(note.key);
      // the words on her screen: if the note changed since (another tab, another person), it is refused
      const res = await putWordsLive(note.serverId, {
        oldText: note.oldText ?? "",
        newText: note.newText ?? "",
      }).catch(() => null);
      if (!res) {
        setBusy(null);
        return say("That didn't go live. Check your internet.");
      }
      if (res.status !== "ok") {
        setBusy(null);
        return say(res.reason);
      }
      const noteId = note.serverId;
      setLive((m) => ({ ...m, [noteId]: res.overrideId }));
      showPage(note);
      if (await waitFor(note.newText ?? "")) focus(note);
      setBusy(null);
      say("Your words are live on the site.", true, {
        label: "Undo",
        run: () => {
          void (async () => {
            setBusy(note.key);
            const back = await undoWords(res.overrideId).catch(() => null);
            setBusy(null);
            if (!back || back.status === "locked")
              return say(back?.reason ?? "That didn't undo. Check your internet.");
            setLive((m) => {
              const copy = { ...m };
              delete copy[noteId];
              return copy;
            });
            showPage(note);
            say("Taken off the site. Visitors see the old words again.", true);
          })();
        },
      });
    },
    [say, showPage, waitFor, focus]
  );

  const isLive = useCallback(
    (note: LocalNote) => Boolean(note.serverId && live[note.serverId]),
    [live]
  );

  /** The button on a word change in "What you've done", where words can go live. */
  const button = (note: LocalNote) => {
    if (!canPutLive || !note.serverId || !livePage(note.pagePath)) return null;
    const on = isLive(note);
    return (
      <button
        type="button"
        className={on ? styles.small : styles.smallGo}
        disabled={busy === note.key}
        aria-busy={busy === note.key || undefined}
        onClick={() => void (on ? takeOff(note) : putLive(note))}
      >
        {on ? "Take off the site" : "Put live"}
      </button>
    );
  };

  return { isLive, button, takeOff };
}
