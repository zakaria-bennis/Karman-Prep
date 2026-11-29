"use client";

// Chat, for a parent (founder, 2026-11-16: parents read the tutor chat only, never the class or
// classmates). Three views behind one springy switch:
//   Notes     what the tutor wrote for the family after each session, newest first
//   Tutor     the student's own chat with their tutor, to read (the iMessage look of the student's
//             Chat: the student's messages blue on the right, the tutor's gray on the left). Photos
//             and shared questions are named, never opened: either may carry an answer.
//   Messages  the family's own conversation with the tutor and the team, with Write
import { motion } from "framer-motion";
import { useState } from "react";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { tick } from "@/app/dashboard/student/_portal/sound";
import { KIND_LABEL } from "@/lib/parent/messages-model";
import { Empty, Piece, dayWord, timeOf } from "./bits";
import { useChild, useParent } from "./context";
import styles from "./styles";

type View = "notes" | "tutor" | "messages";

export function Chat() {
  const child = useChild();
  const { ask, still } = useParent();
  const [view, setView] = useState<View>(child.notes.length ? "notes" : "tutor");
  const names: Record<View, string> = {
    notes: "Notes",
    tutor: child.tutor ? `${child.firstName} and ${child.tutor}` : "Tutor chat",
    messages: "Messages",
  };

  return (
    <div className={styles.chat}>
      <div className={`${lib.filter} ${styles.views}`} role="group" aria-label="Chat">
        {(["notes", "tutor", "messages"] as View[]).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => {
              setView(v);
              tick();
            }}
          >
            {view === v && (
              <motion.span
                layoutId="kp-parent-chat"
                className={lib.lens}
                transition={
                  still ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 34 }
                }
              />
            )}
            <span>{names[v]}</span>
          </button>
        ))}
      </div>

      {view === "notes" && (
        <Piece label="Notes" className={styles.thread}>
          {child.notes.length ? (
            <ul className={styles.notes}>
              {child.notes.map((n) => (
                <li key={n.id}>
                  <p>{n.body}</p>
                  <footer>
                    {n.from ?? "Your tutor"}, {dayWord(n.at)}
                  </footer>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>After each session, the tutor&rsquo;s note for you appears here.</Empty>
          )}
        </Piece>
      )}

      {view === "tutor" && (
        <Piece label={names.tutor} className={styles.thread}>
          {child.chat.length ? (
            <ol className={styles.bubbles}>
              {child.chat.map((m, i) => {
                const prev = child.chat[i - 1];
                const newDay = !prev || dayWord(prev.at) !== dayWord(m.at);
                return (
                  <li key={m.id} data-mine={m.mine || undefined}>
                    {newDay && <p className={styles.day}>{dayWord(m.at)}</p>}
                    {!m.mine && (!prev || prev.mine || newDay) && (
                      <p className={styles.who}>{m.who}</p>
                    )}
                    <p className={styles.bubble} data-extra={m.extra ?? undefined}>
                      {m.text ?? (m.extra === "photo" ? "Photo" : "Shared a question")}
                    </p>
                  </li>
                );
              })}
            </ol>
          ) : (
            <Empty>
              {child.tutor
                ? `When ${child.firstName} and ${child.tutor} message, you can read it here.`
                : `Once ${child.firstName} has a tutor, their chat appears here.`}
            </Empty>
          )}
          <p className={styles.small}>{child.firstName} knows you can read this chat.</p>
        </Piece>
      )}

      {view === "messages" && (
        <Piece label="Messages" className={styles.thread}>
          {child.thread.length ? (
            <ol className={styles.bubbles}>
              {child.thread.map((m, i) => {
                const prev = child.thread[i - 1];
                const newDay = !prev || dayWord(prev.createdAt) !== dayWord(m.createdAt);
                return (
                  <li key={m.id} data-mine={m.from === "parent" || undefined}>
                    {newDay && <p className={styles.day}>{dayWord(m.createdAt)}</p>}
                    {m.from === "staff" && <p className={styles.who}>{m.authorName ?? "Karman"}</p>}
                    <p className={styles.bubble}>
                      {m.kind !== "message" && (
                        <b className={styles.kindTag}>
                          {KIND_LABEL[m.kind]}
                          {m.sessionStartsAt &&
                            `, ${dayWord(m.sessionStartsAt)} ${timeOf(m.sessionStartsAt)}`}
                        </b>
                      )}
                      {m.body}
                    </p>
                  </li>
                );
              })}
            </ol>
          ) : (
            <Empty>Write to the tutor and the team. We answer within a day.</Empty>
          )}
          <button type="button" className={styles.go} onClick={() => ask({ kind: "message" })}>
            Write
          </button>
        </Piece>
      )}
    </div>
  );
}
