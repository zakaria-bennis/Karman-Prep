"use client";
// What a highlight offers when it is pressed: its three colours, a note, and Remove. One small
// pane of glass, nothing to open inside it. A note is kept as it is typed, so there is no Save;
// pressing anywhere else puts the pane away. (Founder, 2026-11-17: removing a highlight and
// adding a note to one "must be very easy".)
import { motion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { HighlightColor } from "@/lib/quiz/workspace";
import shell from "./quiz-shell.module.css";
import styles from "./annotate.module.css";
import { useAnnotations } from "./annotation-context";
import { NoteIcon, TrashIcon } from "./icons";
import { SPRING, useShellMotion } from "./motion";

const COLORS: HighlightColor[] = [1, 2, 3];
/** The pane's width with a note open, for keeping it inside the page. */
export const MENU_WIDTH = 292;
/** The pane's height with its one row (colours, Note, Remove): 44 px buttons and 5 px of glass; with a line of a note
 *  under it; and with two. */
const HEIGHT = { row: 54, line: 102, note: 124 };
/** Where the pane can go: its foot `over` the highlight, where `room` px are free, or its top `under` the block. */
export type Place = { room: number; over: number; under: number };
/** Above the highlight wherever it fits, so the lines read next stay clear. A note takes one line where there is no
 *  room for two, and goes under the text where there is none for one: never under the top bar (2026-12-24). */
export function fit({ room, over, under }: Place, noting: boolean) {
  const below = room < (noting ? HEIGHT.line : HEIGHT.row);
  return { below, top: below ? under : over, lines: below || room >= HEIGHT.note ? 2 : 1 };
}

export function HighlightMenu({
  id,
  left,
  place,
  byKey,
  onClose,
}: {
  id: number;
  left: number;
  place: Place;
  /** Opened from the keyboard: focus goes into the pane. */
  byKey: boolean;
  onClose(): void;
}) {
  const ctx = useAnnotations();
  const { reduced } = useShellMotion();
  const box = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement | null>(null);
  const wantFocus = useRef(false);
  const highlight = ctx?.highlights.find((h) => h.id === id);
  const [noting, setNoting] = useState(!!highlight?.note);
  const { below, top, lines } = fit(place, noting);
  // The pane stays on the page's card of glass, which is drawn --pane-gap in from the pane's edges:
  // its real width (the row of colours, Note and Remove, or the note's box) is measured once it is
  // there, and the pane moves left as far as it must.
  const [x, setX] = useState(left);
  useLayoutEffect(() => {
    const el = box.current;
    const pane = el?.offsetParent;
    if (!el || !(pane instanceof HTMLElement)) return setX(left);
    const gap = parseFloat(getComputedStyle(pane).getPropertyValue("--pane-gap")) || 0;
    const most = pane.clientWidth - gap - 4 - el.offsetWidth;
    setX(Math.max(gap + 4, Math.min(left, most)));
  }, [left, noting]);

  useEffect(() => {
    if (byKey) box.current?.querySelector<HTMLElement>("[aria-checked='true']")?.focus();
  }, [byKey]);
  // a press anywhere else puts the pane away
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  }, [onClose]);

  if (!ctx || !highlight) return null;
  const remove = () => {
    ctx.remove(id);
    onClose();
  };
  return (
    <motion.div
      ref={box}
      role="toolbar"
      aria-label="Highlight"
      data-highlight-menu=""
      className={`${styles.menu} ${shell.glass}`}
      style={{ left: x, top }}
      data-placement={below ? "below" : "above"}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: below ? -6 : 6, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={reduced ? { duration: 0.15 } : SPRING}
      onKeyDown={(e) => {
        const typing = e.target instanceof HTMLTextAreaElement;
        if ((e.key === "Delete" || e.key === "Backspace") && !typing) {
          e.preventDefault();
          remove();
        }
        // the quiz's own keys (A to D, the arrows) stay out of a note being typed
        if (typing && e.key !== "Escape") e.stopPropagation();
      }}
      // pressing the pane never drops the page's selection or takes the focus from a note
      onPointerDown={(e) => !(e.target instanceof HTMLTextAreaElement) && e.preventDefault()}
    >
      <div className={styles.row}>
        <div className={styles.colours} role="radiogroup" aria-label="Highlight color">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={highlight.color === c}
              aria-label={`Color ${c}`}
              className={styles.colour}
              onClick={() => ctx.recolor(id, c)}
            >
              <span style={{ background: `var(--quiz-highlight-${c})` }} />
            </button>
          ))}
        </div>
        <span className={styles.rule} aria-hidden="true" />
        <button
          type="button"
          className={styles.act}
          aria-pressed={noting}
          onClick={() => {
            // the box takes the focus the moment it is there (see its ref)
            wantFocus.current = true;
            setNoting(true);
            area.current?.focus();
          }}
        >
          <NoteIcon size={18} />
          Note
        </button>
        <button type="button" className={styles.act} onClick={remove}>
          <TrashIcon size={18} />
          Remove
        </button>
      </div>
      {noting && (
        <textarea
          ref={(el) => {
            area.current = el;
            if (el && wantFocus.current) el.focus();
            wantFocus.current = false;
          }}
          className={styles.note}
          aria-label="Note"
          placeholder="Write a note"
          rows={lines}
          maxLength={500}
          value={highlight.note ?? ""}
          onChange={(e) => ctx.note(id, e.target.value)}
        />
      )}
    </motion.div>
  );
}
