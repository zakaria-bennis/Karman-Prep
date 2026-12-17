"use client";

// Writing a note: one box to type in. It saves by itself as she types (the first words make the
// note; it goes straight to Zakaria) and says so under the box. What the note is about (looks, how it
// works, words) is tucked under "More"; most notes never need it.
import { useEffect, useId, useRef, useState } from "react";
import type { NoteCategory } from "@/lib/page-studio/schemas";
import { Check, Chevron, Close, Cloud } from "./icons";
import { CATEGORIES, friendly, type LocalNote } from "./words";
import styles from "./helper.module.css";

interface Props {
  note: LocalNote;
  /** Already saved once (so the list and undo know it). */
  exists: boolean;
  waiting: boolean;
  offline: boolean;
  onChange: (note: LocalNote, first: boolean) => void;
  onRemove: () => void;
  onClose: () => void;
}

export default function NoteSheet({
  note,
  exists,
  waiting,
  offline,
  onChange,
  onRemove,
  onClose,
}: Props) {
  const [body, setBody] = useState(note.body);
  const [more, setMore] = useState(false);
  const typed = useRef(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();

  // a new note opens ready to type; an old one opens to read first (no keyboard jumping up)
  useEffect(() => {
    if (!exists) box.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note.key]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const change = (next: Partial<LocalNote>) => {
    const first = !typed.current;
    typed.current = true;
    onChange({ ...note, body, ...next }, first);
  };

  const said = body.trim().length > 0;
  let status: React.ReactNode = <span>Your note saves by itself as you type.</span>;
  if (said && exists && waiting && offline)
    status = (
      <span className={styles.savedWait}>
        <Cloud /> Not saved yet. It will save by itself when the internet is back.
      </span>
    );
  else if (said && exists && waiting) status = <span>Saving</span>;
  else if (said && exists)
    status = (
      <span className={styles.savedOk}>
        <Check /> Saved. Zakaria will see it.
      </span>
    );

  return (
    <section className={`${styles.panel} ${styles.glass}`} aria-labelledby={titleId}>
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle} id={titleId}>
          {exists ? "Your note" : "Leave a note"}
        </h2>
        <button type="button" className={styles.iconBtn} onClick={onClose} aria-label="Close">
          <Close />
        </button>
      </div>
      <p className={styles.about}>
        About <strong>{friendly(note.label)}</strong>
      </p>
      <textarea
        ref={box}
        className={styles.field}
        value={body}
        maxLength={4000}
        placeholder="What do you think? Anything at all."
        aria-label="Your note"
        onChange={(e) => {
          setBody(e.target.value);
          change({ body: e.target.value });
        }}
      />
      <p className={styles.saved} aria-live="polite">
        {status}
      </p>
      <div className={styles.row}>
        <button type="button" className={styles.go} onClick={onClose}>
          Done
        </button>
        {exists && (
          <button type="button" className={styles.quiet} onClick={onRemove}>
            Remove note
          </button>
        )}
      </div>
      <div className={styles.group}>
        <button
          type="button"
          className={styles.small}
          aria-expanded={more}
          onClick={() => setMore((m) => !m)}
        >
          More <Chevron />
        </button>
        {more && (
          <div className={styles.chips} role="group" aria-label="What is it about?">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={styles.chip}
                aria-pressed={note.category === c.id}
                onClick={() => change({ category: c.id as NoteCategory })}
              >
                {c.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
