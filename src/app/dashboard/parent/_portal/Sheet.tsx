"use client";

// The message sheet: a placard to write to the tutor (to Karman support with no tutor), or to say a class will be missed. What
// was pressed says what it is about, so it asks for the words alone. The message lands in that
// chat (Chat.tsx), where the answer comes back.
import { useEffect, useRef, useState, useTransition } from "react";
import type { SendKind } from "@/lib/parent/messages-model";
import { SUPPORT } from "@/lib/tutor-parent/model";
import { sendMessageAction } from "../actions";
import { kit } from "@/components/portal-kit/kit";
import { dayWord, timeOf } from "./bits";
import { useParent, type MessageAsk } from "./context";
import { Placard } from "./Placard";
import styles from "./styles";

const PROMPT: Record<SendKind, string> = {
  message: "Write a message",
  miss_class: "Anything the tutor should know? (Optional)",
};

export function Sheet({ ask, onClose }: { ask: MessageAsk | null; onClose: () => void }) {
  const { child, say, refresh } = useParent();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, start] = useTransition();
  /** Whom and what the words in the box were written about. */
  const about = useRef("");
  const childId = child?.id;
  useEffect(() => {
    if (!ask) return;
    setError(null);
    // words left unsent wait for the same ask, and never show under another
    const now = `${childId} ${ask.kind} ${ask.sessionId ?? ""}`;
    if (about.current !== now) setBody("");
    about.current = now;
  }, [ask, childId]);

  if (!child) return null;
  const session = ask?.sessionId ? child.upcoming.find((s) => s.id === ask.sessionId) : undefined;
  // inside a sentence: "today", "tomorrow", "on Friday", "on Jan 9"
  const day = session ? dayWord(session.startsAt) : "";
  const when = /^To(day|morrow)$/.test(day) ? day.toLowerCase() : `on ${day}`;
  const to = child.writesTo ? "tutor" : "support";
  const title: Record<SendKind, string> = {
    message: `Write to ${child.writesTo ?? SUPPORT}`,
    miss_class: session
      ? `${child.firstName} can\u2019t make it ${when} at ${timeOf(session.startsAt)}`
      : `${child.firstName} can\u2019t make it`,
  };

  const send = (asked: MessageAsk) => {
    setError(null);
    start(async () => {
      const r = await sendMessageAction({ studentId: child.id, to, ...asked, body }).catch(() => ({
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
    <Placard open={ask !== null} onClose={onClose} labelledBy="sheet-title">
      {ask && (
        <form
          className={styles.sheetForm}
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
              disabled={sending || (ask.kind === "message" && !body.trim())}
            >
              Send
            </button>
          </div>
        </form>
      )}
    </Placard>
  );
}
