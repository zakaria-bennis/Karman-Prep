"use client";
// Words that can be tapped for what they mean, once the question has been answered, right or wrong.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "./ways.module.css";

/** The card is as wide as its words, up to this. */
const WIDEST = 250;

type Open = { word: string; says: string; at: DOMRect } | null;
const Meanings = createContext<{
  words: Record<string, string>;
  show(open: Open): void;
  open: Open;
}>({ words: {}, show: () => {}, open: null });

export function MeaningProvider({
  words = {},
  children,
}: {
  words?: Record<string, string>;
  children: ReactNode;
}) {
  const [open, show] = useState<Open>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent) return e.key === "Escape" ? show(null) : undefined;
      if (e.target instanceof Element && e.target.closest("[data-meaning]")) return;
      show(null);
    };
    addEventListener("pointerdown", away, true);
    addEventListener("keydown", away, true);
    addEventListener("scroll", away, true);
    return () => {
      removeEventListener("pointerdown", away, true);
      removeEventListener("keydown", away, true);
      removeEventListener("scroll", away, true);
    };
  }, [open]);
  return (
    <Meanings.Provider value={{ words, show, open }}>
      {children}
      {open &&
        createPortal(
          <div
            role="status"
            className={styles.meaning}
            data-under={open.at.top < 150 || undefined}
            style={{
              left: Math.max(12, Math.min(open.at.left - 14, innerWidth - WIDEST - 12)),
              top: open.at.top < 150 ? open.at.bottom + 10 : open.at.top - 8,
            }}
          >
            <b>{open.word.replace(/,$/, "")}</b>
            <span>{open.says}</span>
          </div>,
          document.body
        )}
    </Meanings.Provider>
  );
}

/** Text with its known words made tappable. */
export function Words({ children: text }: { children: string }) {
  const { words, show, open } = useContext(Meanings);
  const known = Object.keys(words).filter((w) => text.includes(w));
  if (!known.length) return text;
  const parts = text.split(new RegExp(`(${known.join("|")})`));
  return parts.map((part, i) =>
    words[part] ? (
      <button
        key={i}
        type="button"
        data-meaning
        className={styles.word}
        aria-expanded={open?.word === part}
        aria-label={`${part.replace(/,$/, "")}: what it means`}
        onClick={(e) => {
          e.stopPropagation();
          const at = e.currentTarget.getBoundingClientRect();
          show(open?.word === part ? null : { word: part, says: words[part], at });
        }}
      >
        {part}
      </button>
    ) : (
      part
    )
  );
}
