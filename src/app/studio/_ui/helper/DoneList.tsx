"use client";

// "What you've done": every note and word change she made, newest first, with where it stands, a way
// to see it on its page, and a way to take it back. A question from Zakaria's side is answered here.
import { useId, useState, type ReactNode } from "react";
import { useDraft } from "@/app/admin/_portal/draft";
import { pageById } from "@/lib/page-studio/inventory";
import { actionReply } from "../../actions";
import { Close } from "./icons";
import { friendly, standing, type LocalNote } from "./words";
import { usePanel } from "./usePanel";
import styles from "./helper.module.css";

interface Props {
  notes: LocalNote[];
  /** The founder only: his helpers' word changes, newest first, to put live or take off. */
  fromHelpers?: { note: LocalNote; by: string }[];
  waiting: ReadonlySet<string>;
  onShow: (note: LocalNote) => void;
  onTakeBack: (note: LocalNote) => void | Promise<void>;
  onAnswered: (note: LocalNote, body: string) => void;
  onClose: () => void;
  say: (text: string) => void;
  /** "Put live" or "Take off the site" on a word change, where words can go live (useLiveWords). */
  wordAction?: (note: LocalNote) => ReactNode;
  /** Whether a word change is live on the site now. */
  isLive?: (note: LocalNote) => boolean;
}

export default function DoneList({
  notes,
  fromHelpers = [],
  waiting,
  onShow,
  onTakeBack,
  onAnswered,
  onClose,
  say,
  wordAction,
  isLive,
}: Props) {
  const titleId = useId();
  const panel = usePanel(onClose);
  const list = [...notes].reverse();

  return (
    <section
      ref={panel}
      tabIndex={-1}
      className={`${styles.panel} ${styles.glass}`}
      aria-labelledby={titleId}
    >
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle} id={titleId}>
          What you&apos;ve done
        </h2>
        <button type="button" className={styles.iconBtn} onClick={onClose} aria-label="Close">
          <Close />
        </button>
      </div>
      {list.length === 0 ? (
        fromHelpers.length > 0 ? null : (
          <p className={styles.empty}>
            Nothing yet. Your notes and changed words will show here, and Zakaria sees each one as
            soon as you make it.
          </p>
        )
      ) : (
        <ul className={styles.items}>
          {list.map((n) => (
            <li key={n.key} className={styles.item}>
              <div className={styles.itemTop}>
                <strong>{pageById(n.pageKey)?.title ?? "A page"}</strong>
                <span>{n.kind === "copy" ? "Changed words" : "Note"}</span>
              </div>
              {n.kind === "copy" ? (
                <p className={styles.itemBody}>
                  <span className={styles.before}>{n.oldText}</span>
                  {" to "}
                  <span className={styles.after}>{n.newText}</span>
                </p>
              ) : (
                <p className={styles.itemBody}>
                  {n.body}
                  <br />
                  <span className={styles.about}>About {friendly(n.label)}</span>
                </p>
              )}
              {n.status === "question" && (
                <Answer note={n} onAnswered={(body) => onAnswered(n, body)} say={say} />
              )}
              <div className={styles.itemActions}>
                <span className={`${styles.state} ${waiting.has(n.key) ? styles.stateWait : ""}`}>
                  {isLive?.(n) && !waiting.has(n.key)
                    ? "Live on the site"
                    : standing(n.status, waiting.has(n.key))}
                </span>
                {n.kind === "copy" && wordAction?.(n)}
                <button type="button" className={styles.small} onClick={() => onShow(n)}>
                  Show me
                </button>
                {(n.status === "sent" || n.status === "question" || n.status === "draft") && (
                  <button type="button" className={styles.small} onClick={() => void onTakeBack(n)}>
                    Undo
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {fromHelpers.length > 0 && (
        <>
          <h3 className={styles.panelTitle}>From your helpers</h3>
          <ul className={styles.items}>
            {fromHelpers.map(({ note: n, by }) => (
              <li key={n.key} className={styles.item}>
                <div className={styles.itemTop}>
                  <strong>{pageById(n.pageKey)?.title ?? "A page"}</strong>
                  <span>{by} changed words</span>
                </div>
                <p className={styles.itemBody}>
                  <span className={styles.before}>{n.oldText}</span>
                  {" to "}
                  <span className={styles.after}>{n.newText}</span>
                </p>
                <div className={styles.itemActions}>
                  <span className={styles.state}>
                    {isLive?.(n) ? "Live on the site" : standing(n.status, false)}
                  </span>
                  {wordAction?.(n)}
                  <button type="button" className={styles.small} onClick={() => onShow(n)}>
                    Show me
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Answer({
  note,
  onAnswered,
  say,
}: {
  note: LocalNote;
  onAnswered: (body: string) => void;
  say: (text: string) => void;
}) {
  const { words: text, change: setText, reset } = useDraft(`studio-answer:${note.serverId}`);
  const [busy, setBusy] = useState(false);
  const asked = [...note.messages].reverse().find((m) => m.author === "claude");
  if (!note.serverId) return null;
  return (
    <div className={styles.answer}>
      {asked && <p className={styles.question}>{asked.body}</p>}
      <textarea
        className={styles.field}
        value={text}
        maxLength={4000}
        placeholder="Your answer"
        aria-label="Your answer"
        onChange={(e) => setText(e.target.value)}
      />
      <div className={styles.row}>
        <button
          type="button"
          className={styles.go}
          disabled={!text.trim() || busy}
          aria-busy={busy || undefined}
          onClick={async () => {
            setBusy(true);
            const res = await actionReply({ id: note.serverId, body: text }).catch(() => null);
            setBusy(false);
            if (!res?.ok) return say(res?.error ?? "That didn't send. Check your internet.");
            onAnswered(text.trim());
            reset();
            say("Thanks. Your answer is on its way.");
          }}
        >
          Answer
        </button>
      </div>
    </div>
  );
}
