"use client";

// The helper's own notes and word changes: shown at once, written to this browser's outbox, then
// saved (actionPutNote) without a Save or Send step. Every change can be undone: the undo list keeps
// what each note was before, and undoing saves that state back (or takes the note away).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StudioNote } from "@/lib/page-studio/types";
import { actionPutNote, actionRemoveNote, actionStudioState } from "../../actions";
import { Outbox, localStore, type Op } from "./outbox";
import { fromPayload, fromServer, toPayload, type LocalNote } from "./words";

export interface UndoStep {
  key: string;
  before: LocalNote | null;
  what: string;
}

const FLUSH_DELAY = 600;
const RETRY_EVERY = 8000;
const REFRESH_EVERY = 30000;

export function useHelperNotes(userId: string, initial: StudioNote[], say: (t: string) => void) {
  const [notes, setNotes] = useState<LocalNote[]>(() =>
    initial.map(fromServer).filter((n): n is LocalNote => n !== null)
  );
  const [waiting, setWaiting] = useState<ReadonlySet<string>>(new Set());
  const [offline, setOffline] = useState(false);
  const [undo, setUndo] = useState<UndoStep[]>([]);
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const sayRef = useRef(say);
  sayRef.current = say;
  const box = useRef<Outbox | null>(null);
  const timer = useRef<number | null>(null);

  // One outbox per person, kept in this browser. Saves left over from a closed tab show again and go.
  useEffect(() => {
    const outbox = new Outbox(
      localStore(`page-studio:outbox:${userId}`),
      async (op: Op) => {
        if (op.kind === "put") {
          const res = await actionPutNote(op.payload);
          return res.ok ? { ok: true, value: res.note } : res;
        }
        return actionRemoveNote({ clientKey: op.key });
      },
      {
        onSent(op, value) {
          if (op.kind !== "put" || !value) return;
          const saved = fromServer(value as StudioNote);
          if (!saved) return;
          setNotes((list) =>
            list.map((n) =>
              n.key === saved.key
                ? { ...n, serverId: saved.serverId, status: saved.status, messages: saved.messages }
                : n
            )
          );
        },
        onRefused(_op, error) {
          sayRef.current(error);
        },
        onChange(pending, isOffline) {
          setWaiting(pending);
          setOffline(isOffline);
        },
      }
    );
    box.current = outbox;
    const left = outbox.pending();
    if (left.length) {
      setNotes((list) => {
        let next = [...list];
        for (const op of left) {
          if (op.kind === "remove") next = next.filter((n) => n.key !== op.key);
          else {
            const n = fromPayload(op.payload);
            if (!n) continue;
            const had = next.find((x) => x.key === n.key);
            next = had
              ? next.map((x) => (x.key === n.key ? { ...x, ...n, serverId: had.serverId } : x))
              : [...next, n];
          }
        }
        return next;
      });
      setWaiting(new Set(left.map((o) => o.key)));
      void outbox.flush();
    }
    const online = () => void outbox.flush();
    window.addEventListener("online", online);
    const retry = window.setInterval(() => {
      if (outbox.pending().length) void outbox.flush();
    }, RETRY_EVERY);
    return () => {
      window.removeEventListener("online", online);
      window.clearInterval(retry);
      box.current = null;
    };
  }, [userId]);

  // Claude's questions and progress show up without reloading.
  useEffect(() => {
    const t = window.setInterval(async () => {
      if (document.hidden || !navigator.onLine) return;
      const res = await actionStudioState().catch(() => null);
      if (!res?.ok) return;
      const pending = new Set(box.current?.pending().map((o) => o.key) ?? []);
      const fresh = new Map(
        res.notes
          .map(fromServer)
          .filter((n): n is LocalNote => n !== null)
          .map((n) => [n.key, n])
      );
      setNotes((list) =>
        list.map((n) => {
          const f = fresh.get(n.key);
          if (!f || pending.has(n.key)) return n;
          return { ...n, serverId: f.serverId, status: f.status, messages: f.messages };
        })
      );
    }, REFRESH_EVERY);
    return () => window.clearInterval(t);
  }, []);

  const soon = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void box.current?.flush(), FLUSH_DELAY);
  }, []);

  /** Shows a note's new state at once and saves it. `step` adds an undo step first. */
  const save = useCallback(
    (note: LocalNote, step?: string) => {
      const before = notesRef.current.find((n) => n.key === note.key) ?? null;
      if (step) setUndo((u) => [...u.slice(-49), { key: note.key, before, what: step }]);
      setNotes((list) =>
        before ? list.map((n) => (n.key === note.key ? note : n)) : [...list, note]
      );
      box.current?.add({ key: note.key, kind: "put", payload: toPayload(note) });
      soon();
    },
    [soon]
  );

  const remove = useCallback(
    (key: string, step?: string) => {
      const before = notesRef.current.find((n) => n.key === key) ?? null;
      if (!before) return;
      if (step) setUndo((u) => [...u.slice(-49), { key, before, what: step }]);
      setNotes((list) => list.filter((n) => n.key !== key));
      box.current?.add({ key, kind: "remove" });
      soon();
    },
    [soon]
  );

  /** Takes back the last change. Returns it, so the screen can put the page back as it was. */
  const undoLast = useCallback((): UndoStep | null => {
    const last = undo[undo.length - 1];
    if (!last) return null;
    setUndo((u) => u.slice(0, -1));
    if (last.before) save(last.before);
    else remove(last.key);
    return last;
  }, [undo, save, remove]);

  /** Takes back one note from the list (its own undo step, so this can be undone too). */
  const takeBack = useCallback((key: string) => remove(key, "took back a note"), [remove]);

  const answered = useCallback((key: string, body: string) => {
    setNotes((list) =>
      list.map((n) =>
        n.key === key
          ? {
              ...n,
              status: "sent",
              messages: [
                ...n.messages,
                {
                  id: `local-${Date.now()}`,
                  author: "helper",
                  body,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : n
      )
    );
  }, []);

  const saved = useMemo(() => notes.filter((n) => n.status !== "dismissed"), [notes]);

  return {
    notes: saved,
    waiting,
    offline,
    canUndo: undo.length > 0,
    lastUndo: undo[undo.length - 1] ?? null,
    save,
    remove,
    undoLast,
    takeBack,
    answered,
    flushNow: () => void box.current?.flush(),
  };
}
