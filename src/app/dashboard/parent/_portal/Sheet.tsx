"use client";

// The message sheet: a piece of glass that rises from the bottom to write to the tutor and the team,
// or to ask for a session to be booked, moved or missed. It closes the natural way: a press outside
// it, Escape, or Send. The message lands in the family's conversation (Chat, Messages), where the
// answer comes back.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, useTransition } from "react";
import { OPEN, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { ping } from "@/app/dashboard/student/_portal/sound";
import { KIND_LABEL, NEEDS_SESSION, type MessageKind } from "@/lib/parent/messages-model";
import { sendMessageAction } from "../actions";
import { dayWord, timeOf } from "./bits";
import { useParent, type Ask } from "./context";
import styles from "./styles";

const PROMPT: Record<MessageKind, string> = {
  message: "Write a message",
  miss_class: "Which class, and why?",
  move_session: "When would work better?",
  book_session: "Which days and times suit you?",
};

export function Sheet({ ask, onClose }: { ask: Ask | null; onClose: () => void }) {
  const { child, still, say, refresh } = useParent();
  const [kind, setKind] = useState<MessageKind>("message");
  const [sessionId, setSessionId] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, start] = useTransition();
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!ask) return;
    setKind(ask.kind);
    setSessionId(ask.sessionId ?? "");
    setError(null);
    const t = window.setTimeout(() => box.current?.focus(), 240);
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", key);
    };
  }, [ask, onClose]);

  if (!child) return null;
  const kinds: MessageKind[] = child.private
    ? ["message", "book_session", "move_session", "miss_class"]
    : child.upcoming.length
      ? ["message", "miss_class"]
      : ["message"];
  const sessions = child.upcoming.filter((s) =>
    kind === "move_session" ? s.kind === "1:1" : true
  );
  const to = child.tutor ? `${child.tutor} and the team` : "the Karman team";

  const send = () => {
    setError(null);
    start(async () => {
      const r = await sendMessageAction({
        studentId: child.id,
        kind,
        sessionId: NEEDS_SESSION.has(kind) ? sessionId : undefined,
        body,
      }).catch(() => ({ ok: false as const, text: "That didn't send. Try again in a minute." }));
      if (!r.ok) return setError(r.text);
      ping();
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
            aria-label={`To ${to}`}
            initial={still ? false : { y: 60, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={still ? undefined : { y: 40, opacity: 0 }}
            transition={still ? STILL : OPEN}
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <p className={styles.sheetTo}>To {to}</p>
            {kinds.length > 1 && (
              <div className={styles.chips} role="radiogroup" aria-label="About">
                {kinds.map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={k === kind}
                    onClick={() => setKind(k)}
                  >
                    {KIND_LABEL[k]}
                  </button>
                ))}
              </div>
            )}
            {NEEDS_SESSION.has(kind) &&
              (sessions.length ? (
                <div className={styles.chips} role="radiogroup" aria-label="Session">
                  {sessions.slice(0, 6).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      role="radio"
                      aria-checked={s.id === sessionId}
                      onClick={() => setSessionId(s.id)}
                    >
                      {dayWord(s.startsAt)} {timeOf(s.startsAt)}
                    </button>
                  ))}
                </div>
              ) : (
                <p className={styles.sheetError}>Nothing is booked to change.</p>
              ))}
            <label className={styles.field}>
              <span className={styles.hidden}>{PROMPT[kind]}</span>
              <textarea
                ref={box}
                value={body}
                maxLength={4000}
                rows={4}
                placeholder={PROMPT[kind]}
                onChange={(e) => setBody(e.target.value)}
              />
            </label>
            {error && (
              <p className={styles.sheetError} role="alert">
                {error}
              </p>
            )}
            <div className={styles.sheetRow}>
              <button type="button" className={styles.quiet} onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className={styles.go}
                disabled={sending || !body.trim() || (NEEDS_SESSION.has(kind) && !sessionId)}
              >
                {sending ? "Sending" : "Send"}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
