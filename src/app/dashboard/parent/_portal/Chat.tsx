"use client";

// Chat, for a parent. Up to three views behind one switch:
//   Notes     what the tutor wrote for the family after each session, newest first
//   Tutor     the student's own chat with their tutor, to read (founder, 2026-11-16: parents read the tutor
//             chat only, never the class or classmates). Photos and shared questions are named, never
//             opened: either may carry an answer.
//   Messages  the family's own conversation with the tutor and the team, written here and answered here
// A Pro family has no tutor, so it has Messages alone and no switch.
import { motion } from "framer-motion";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { KIND_LABEL } from "@/lib/parent/messages-model";
import { markReadAction, sendMessageAction } from "../actions";
import { Empty, Piece, dayWord, timeOf } from "./bits";
import { useChild, useParent } from "./context";
import { isTaught } from "./nav";
import styles from "./styles";

type View = "notes" | "tutor" | "messages";

interface Line {
  id: string;
  mine: boolean;
  who: string;
  at: string;
  words: ReactNode;
  /** A photo or a shared question, named only. */
  extra?: boolean;
  /** Sent, and not answered for by the server yet. */
  sending?: boolean;
}

/** A conversation, oldest first, opened at its newest line. */
function Lines({ lines, foot }: { lines: Line[]; foot?: ReactNode }) {
  const { still } = useParent();
  const list = useRef<HTMLOListElement>(null);
  const seen = useRef(lines.length);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [lines.length]);
  return (
    <ol className={styles.bubbles} ref={list}>
      {lines.map((m, i) => {
        const prev = lines[i - 1];
        const newDay = !prev || dayWord(prev.at) !== dayWord(m.at);
        return (
          <motion.li
            key={m.id}
            data-mine={m.mine || undefined}
            initial={still || i < seen.current ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={still ? STILL : SLIDE}
          >
            {newDay && <p className={styles.day}>{dayWord(m.at)}</p>}
            {!m.mine && (newDay || prev.mine || prev.who !== m.who) && (
              <p className={styles.who}>{m.who}</p>
            )}
            <p
              className={styles.bubble}
              data-extra={m.extra || undefined}
              data-sending={m.sending || undefined}
            >
              {m.words}
            </p>
          </motion.li>
        );
      })}
      {foot}
    </ol>
  );
}

function Notes() {
  const { notes, failed } = useChild();
  return (
    <Piece label="Notes" className={styles.notesPiece}>
      {failed.includes("notes") ? (
        <DidntLoad inline />
      ) : notes.length ? (
        <ul className={styles.notes}>
          {notes.map((n) => (
            <li key={n.id}>
              <p>{n.body}</p>
              <footer>
                {n.from ?? "Tutor"}, {dayWord(n.at)}
              </footer>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>The tutor writes a note after each session</Empty>
      )}
    </Piece>
  );
}

function TutorChat({ name }: { name: string }) {
  const child = useChild();
  const failed = child.failed.includes("chat");
  return (
    <Piece label={name} className={styles.thread}>
      {failed ? (
        <DidntLoad inline />
      ) : child.chat.length ? (
        <Lines
          lines={child.chat.map((m) => ({
            id: m.id,
            mine: m.mine,
            who: m.who,
            at: m.at,
            words: m.text ?? (m.extra === "photo" ? "Photo" : "Shared a question"),
            extra: m.text === null,
          }))}
        />
      ) : (
        <Empty>
          {child.tutor
            ? `Nothing between ${child.firstName} and ${child.tutor} yet`
            : "Starts when a tutor is matched"}
        </Empty>
      )}
      {!failed && <p className={styles.threadFoot}>{child.firstName} knows you can read this</p>}
    </Piece>
  );
}

const SEND = (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path d="M12 19V5M6 11l6-6 6 6" />
  </svg>
);

/** The family's own conversation. What is written shows at once and stays in the box if it did not send. */
function Messages() {
  const child = useChild();
  const { refresh } = useParent();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [going, setGoing] = useState<{ body: string; after: number } | null>(null);
  const [busy, start] = useTransition();
  const failed = child.failed.includes("messages");
  const { id, thread } = child;
  const unread = thread.some((m) => m.from === "staff" && !m.readAt);
  const to = child.tutor ? `${child.tutor} and the team` : "the Karman team";

  // an answer is read once this page shows it: the mark on Chat and the line on Home go with it
  useEffect(() => {
    if (unread)
      markReadAction(id).then(
        (r) => r.ok && refresh(),
        () => undefined
      );
  }, [unread, id, refresh]);
  // the server's copy of what was sent has come back: it takes the place of ours
  if (going && thread.length > going.after) setGoing(null);

  const send = () => {
    const body = draft.trim();
    if (!body || busy) return;
    setError(null);
    setDraft("");
    setGoing({ body, after: thread.length });
    start(async () => {
      const r = await sendMessageAction({ studentId: id, kind: "message", body }).catch(() => ({
        ok: false as const,
        text: "That didn't send. Try again in a minute.",
      }));
      if (!r.ok) {
        setGoing(null);
        setDraft(body);
        return setError(r.text);
      }
      refresh();
    });
  };
  const lines: Line[] = thread.map((m) => ({
    id: m.id,
    mine: m.from === "parent",
    who: m.authorName ?? "Karman",
    at: m.createdAt,
    words: (
      <>
        {m.kind !== "message" && (
          <b className={styles.kindTag}>
            {KIND_LABEL[m.kind]}
            {m.sessionStartsAt && `, ${dayWord(m.sessionStartsAt)} ${timeOf(m.sessionStartsAt)}`}
          </b>
        )}
        {m.body}
      </>
    ),
  }));
  if (going)
    lines.push({
      id: "going",
      mine: true,
      who: "",
      at: new Date().toISOString(),
      words: going.body,
      sending: true,
    });

  if (failed)
    return (
      <Piece label="Messages">
        <DidntLoad inline />
      </Piece>
    );
  return (
    <Piece label="Messages" className={styles.thread}>
      {lines.length ? (
        <Lines
          lines={lines}
          foot={
            // said under what was just asked, where a toast would lie over the box
            lines.at(-1)?.mine && <li className={styles.threadFoot}>We answer within a day</li>
          }
        />
      ) : (
        <Empty>We answer within a day</Empty>
      )}
      <form
        className={styles.write}
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <label>
          <span className={styles.hidden}>Write to {to}</span>
          <textarea
            value={draft}
            rows={1}
            maxLength={4000}
            placeholder={`Write to ${to}`}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
              // on a phone Enter is a new line, as in any chat there
              if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
              e.preventDefault();
              send();
            }}
          />
        </label>
        <button
          type="submit"
          className={styles.sendBtn}
          aria-label="Send"
          disabled={!draft.trim() || busy}
        >
          {SEND}
        </button>
      </form>
      {error && (
        <p className={styles.sheetError} role="alert">
          {error}
        </p>
      )}
    </Piece>
  );
}

export function Chat() {
  const child = useChild();
  const { still } = useParent();
  const waiting = child.thread.some((m) => m.from === "staff" && !m.readAt);
  const views: View[] = isTaught(child) ? ["notes", "tutor", "messages"] : ["messages"];
  // an answer waiting opens first
  const [view, setView] = useState<View>(waiting ? "messages" : views[0]);
  const shown = views.includes(view) ? view : views[0];
  const names: Record<View, string> = {
    notes: "Notes",
    tutor: child.tutor ? `${child.firstName} and ${child.tutor}` : "Tutor chat",
    messages: "Messages",
  };

  return (
    <div className={styles.chat} data-switch={views.length > 1 || undefined}>
      {views.length > 1 && (
        <div className={`${lib.filter} ${styles.views}`} role="group" aria-label="Chat">
          {views.map((v) => (
            <button key={v} type="button" aria-pressed={shown === v} onClick={() => setView(v)}>
              {shown === v && (
                <motion.span
                  layoutId="kp-parent-chat"
                  className={lib.lens}
                  transition={
                    still ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 34 }
                  }
                />
              )}
              <span>
                {names[v]}
                {v === "messages" && waiting && shown !== v && (
                  <i className={styles.unread} role="img" aria-label="unread" />
                )}
              </span>
            </button>
          ))}
        </div>
      )}
      {shown === "notes" && <Notes />}
      {shown === "tutor" && <TutorChat name={names.tutor} />}
      {shown === "messages" && <Messages key={child.id} />}
    </div>
  );
}
