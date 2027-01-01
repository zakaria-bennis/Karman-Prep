"use client";

// Chat, for a parent (founder, 2026-12-30). Two names on top, each a private chat of this parent's own:
//   the tutor       by first name. With no tutor yet, only the other one is there.
//   Karman support  the team
// and beside them two things to read:
//   Notes           what the tutor wrote for the family after each session, newest first
//   student's chat  the student's own chat with their tutor (founder, 2026-11-16: parents read the tutor chat
//                   only, never the class or classmates). Photos and shared questions are named, never opened:
//                   either may carry an answer.
import { motion } from "framer-motion";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { kit } from "@/components/portal-kit/kit";
import { KIND_LABEL, type ChatWith } from "@/lib/parent/messages-model";
import type { ChildView } from "@/lib/parent/view";
import { SUPPORT } from "@/lib/tutor-parent/model";
import { markReadAction, sendMessageAction } from "../actions";
import { Empty, Piece, dayWord, timeOf } from "./bits";
import { useChild, useParent } from "./context";
import { isTaught } from "./nav";
import styles from "./styles";

type View = ChatWith | "notes" | "student";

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
    <Piece label="Statuses" className={styles.notesPiece}>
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
        <Empty>The tutor writes a status after each session</Empty>
      )}
    </Piece>
  );
}

function StudentChat({ name }: { name: string }) {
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

/** The two chats as one kind of line, oldest first. */
const saidIn = (child: ChildView, to: ChatWith) =>
  to === "tutor"
    ? child.letters.map((m) => ({ ...m, mine: m.from === "parent", who: m.who ?? "Tutor" }))
    : child.thread.map((m) => ({
        ...m,
        mine: m.from === "parent",
        who: SUPPORT,
        at: m.createdAt,
      }));
const isWaiting = (child: ChildView, to: ChatWith) =>
  saidIn(child, to).some((m) => !m.mine && !m.readAt);

/** What is written and not sent, by parent, child and chat: another child or another page looked at meanwhile does not lose
 *  it. In this tab's memory only, so nobody reads it after the page is closed. */
const unsent = new Map<string, string>();

/** One of the parent's own chats. What is written shows at once and stays in the box if it did not send. */
function Talk({ to, name, onSupport }: { to: ChatWith; name: string; onSupport: () => void }) {
  const child = useChild();
  const { refresh, data } = useParent();
  const box = `${data.parent.email} ${child.id} ${to}`;
  const [draft, setDraft] = useState(() => unsent.get(box) ?? "");
  useEffect(() => void unsent.set(box, draft), [box, draft]);
  const [error, setError] = useState<string | null>(null);
  /** What is on its way: the last message when it was sent, and, once it is in, the child as read then. */
  const [going, setGoing] = useState<{
    body: string;
    after: string | undefined;
    seen?: ChildView;
  } | null>(null);
  const latest = useRef(child);
  useEffect(() => {
    latest.current = child;
  }, [child]);
  const [busy, start] = useTransition();
  const failed = child.failed.includes(to === "tutor" ? "letters" : "messages");
  const { id } = child;
  const thread = saidIn(child, to);
  const unread = isWaiting(child, to);
  /** A tutor who no longer teaches the student is read, not written to. */
  const closed = to === "tutor" && !child.writesTo;

  // an answer is read once this page shows it: the mark on Chat and the line on Home go with it
  useEffect(() => {
    if (unread)
      markReadAction(id, to).then(
        (r) => r.ok && refresh(),
        () => undefined
      );
  }, [unread, id, to, refresh]);
  // the server's copy of what was sent has come back: it takes the place of ours. The same words pressed
  // twice are kept once, so the page read again after the send ends it too
  const last = thread.at(-1)?.id;
  if (going && (last !== going.after || (going.seen && going.seen !== child))) setGoing(null);

  const send = () => {
    const body = draft.trim();
    if (!body || busy) return;
    setError(null);
    setDraft("");
    setGoing({ body, after: last });
    start(async () => {
      const r = await sendMessageAction({ studentId: id, to, kind: "message", body }).catch(() => ({
        ok: false as const,
        text: "That didn't send. Try again in a minute.",
      }));
      if (!r.ok) {
        setGoing(null);
        // before anything typed meanwhile
        setDraft((typed) => (typed.trim() ? `${body}\n${typed}` : body));
        return setError(r.text);
      }
      setGoing((g) => g && { ...g, seen: latest.current });
      refresh();
    });
  };
  const lines: Line[] = thread.map((m) => ({
    id: m.id,
    mine: m.mine,
    who: m.who,
    at: m.at,
    words: (
      <>
        {m.kind !== "message" && m.kind !== "status" && (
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
      <Piece label={name}>
        <DidntLoad inline />
      </Piece>
    );
  return (
    <Piece label={name} className={styles.thread}>
      {lines.length ? (
        <Lines
          lines={lines}
          foot={
            // said under what was just asked, where a toast would lie over the box
            to === "support" &&
            lines.at(-1)?.mine && <li className={styles.threadFoot}>We answer within a day</li>
          }
        />
      ) : (
        <Empty>
          {to === "support"
            ? "We answer within a day"
            : `Ask ${name} anything about ${child.firstName}`}
        </Empty>
      )}
      {closed ? (
        <div className={styles.shut}>
          <p>
            {name} no longer teaches {child.firstName}
          </p>
          <button type="button" className={kit.go} onClick={onSupport}>
            Write to {SUPPORT}
          </button>
        </div>
      ) : (
        <form
          className={styles.write}
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <label>
            <span className={styles.hidden}>Write to {name}</span>
            <textarea
              value={draft}
              rows={1}
              placeholder={`Write to ${name}`}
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
      )}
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
  const { still, refresh, data } = useParent();
  // their tutor now, or the last one who wrote with them
  const tutor =
    child.writesTo ??
    (child.letters.length || child.failed.includes("letters")
      ? (child.letters.findLast((m) => m.who)?.who ?? child.tutor)
      : null);
  const talks: ChatWith[] = tutor ? ["tutor", "support"] : ["support"];
  const reads: View[] = isTaught(child) ? ["notes", "student"] : [];
  // an answer waiting opens first
  const [view, setView] = useState<View>(talks.find((t) => isWaiting(child, t)) ?? talks[0]);
  const shown = [...talks, ...reads].includes(view) ? view : talks[0];
  const names: Record<View, string> = {
    tutor: tutor ?? "Tutor",
    support: SUPPORT,
    notes: "Statuses",
    student: child.tutor ? `${child.firstName} and ${child.tutor}` : "Tutor chat",
  };

  // back on this tab after a while away: what came in meanwhile
  useEffect(() => {
    const back = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [refresh]);

  return (
    <div
      className={styles.chat}
      data-kids={data.children.length > 1 || undefined}
      data-reads={reads.length > 0 || undefined}
    >
      <div className={styles.chatTop}>
        <div className={`${lib.filter} ${styles.views}`} role="group" aria-label="Write to">
          {talks.map((v) => (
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
                {shown !== v && isWaiting(child, v) && (
                  <i className={styles.unread} role="img" aria-label="unread" />
                )}
              </span>
            </button>
          ))}
        </div>
        {reads.length > 0 && (
          <div className={styles.reads} role="group" aria-label="Read">
            {reads.map((v) => (
              <button
                key={v}
                type="button"
                className={kit.quiet}
                aria-pressed={shown === v}
                onClick={() => setView(v)}
              >
                {names[v]}
              </button>
            ))}
          </div>
        )}
      </div>
      {shown === "notes" && <Notes />}
      {shown === "student" && <StudentChat name={names.student} />}
      {(shown === "tutor" || shown === "support") && (
        <Talk
          key={`${child.id} ${shown}`}
          to={shown}
          name={names[shown]}
          onSupport={() => setView("support")}
        />
      )}
    </div>
  );
}
