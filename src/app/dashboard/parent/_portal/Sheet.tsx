"use client";

// The message sheet: a piece of glass that rises from the bottom to write to the tutor and the team, or to
// ask for a session to be booked, moved or missed. What was pressed says what it is about, so it asks for
// the words alone. It closes the natural way: a press outside it, Escape, or Send, and the focus goes back
// to the button that opened it. The message lands in the family's conversation (Chat, Messages), where the
// answer comes back.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, useTransition } from "react";
import { OPEN, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import type { MessageKind } from "@/lib/parent/messages-model";
import { sendMessageAction } from "../actions";
import { kit } from "@/components/portal-kit/kit";
import { dayWord, timeOf } from "./bits";
import { useParent, type Ask } from "./context";
import styles from "./styles";

const PROMPT: Record<MessageKind, string> = {
  message: "Write a message",
  miss_class: "Is there anything the tutor should know?",
  move_session: "When would work better?",
  book_session: "Which days and times suit you?",
};

export function Sheet({ ask, onClose }: { ask: Ask | null; onClose: () => void }) {
  const { child, still, say, refresh } = useParent();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, start] = useTransition();
  const box = useRef<HTMLTextAreaElement>(null);
  /** What the words in the box were written about. */
  const about = useRef("");

  useEffect(() => {
    if (!ask) return;
    setError(null);
    // words left unsent wait for the same ask, and never show under another
    const now = `${ask.kind} ${ask.sessionId ?? ""}`;
    if (about.current !== now) setBody("");
    about.current = now;
    const from = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => box.current?.focus(), 240);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      // Tab stays in the sheet: from the last control round to the first, and the other way
      const form = box.current?.form;
      if (e.key !== "Tab" || !form) return;
      const all = form.querySelectorAll<HTMLElement>("textarea, button:not(:disabled)");
      const at = document.activeElement;
      const out = !form.contains(at);
      if (e.shiftKey ? out || at === all[0] : out || at === all[all.length - 1]) {
        e.preventDefault();
        all[e.shiftKey ? all.length - 1 : 0].focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", key);
      from?.focus({ preventScroll: true });
    };
  }, [ask, onClose]);

  if (!child) return null;
  const session = ask?.sessionId ? child.upcoming.find((s) => s.id === ask.sessionId) : undefined;
  const when = session ? `${dayWord(session.startsAt)}, ${timeOf(session.startsAt)}` : "";
  const title: Record<MessageKind, string> = {
    message: `Write to ${child.tutor ?? "Karman"}`,
    miss_class: `Can\u2019t make ${when}`,
    move_session: `Move ${when}`,
    book_session: "Book a session",
  };

  const send = (asked: Ask) => {
    setError(null);
    start(async () => {
      const r = await sendMessageAction({ studentId: child.id, ...asked, body }).catch(() => ({
        ok: false as const,
        text: "That didn't send. Try again in a minute.",
      }));
      if (!r.ok) return setError(r.text);
      setBody("");
      onClose();
      say(r.text);
      refresh();
    });
  };

  return (
    <AnimatePresence>
      {ask && (
        <motion.div
          key="sheet"
          className={styles.scrim}
          initial={still ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={still ? undefined : { opacity: 0 }}
          onPointerDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.form
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sheet-title"
            initial={still ? false : { y: 60, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={still ? undefined : { y: 40, opacity: 0 }}
            transition={still ? STILL : OPEN}
            onSubmit={(e) => {
              e.preventDefault();
              send(ask);
            }}
          >
            <h2 id="sheet-title" className={styles.sheetTitle}>
              {title[ask.kind]}
            </h2>
            <label className={styles.field}>
              <span className={styles.hidden}>{PROMPT[ask.kind]}</span>
              <textarea
                ref={box}
                value={body}
                maxLength={4000}
                rows={4}
                placeholder={PROMPT[ask.kind]}
                onChange={(e) => setBody(e.target.value)}
              />
            </label>
            {error && (
              <p className={styles.sheetError} role="alert">
                {error}
              </p>
            )}
            <div className={styles.sheetRow}>
              <button type="button" className={kit.quiet} onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className={kit.go}
                aria-busy={sending || undefined}
                disabled={sending || !body.trim()}
              >
                Send
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
