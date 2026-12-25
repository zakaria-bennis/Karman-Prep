"use client";
// Words that can be tapped for what they mean, once the question has been answered, right or wrong
// (founder, 2026-12-23). The buttons lie over the question's own words, wherever they stand.
import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Guide } from "@/lib/explanations/guide";
import MathText from "../../MathText";
import { linesOf, rangesOf, type Box } from "./lit-places";
import styles from "./marks.module.css";

/** The card is as wide as its words, up to this. */
const WIDEST = 250;
const PLACES = ["text", "A", "B", "C", "D"] as const;

/** "\\(y\\)-intercept" as its letters stand on the page. */
const plain = (word: string) => word.replace(/\\[()]/g, "");

/** The word, then as one or as many ("algorithm" for "algorithms"), where the question has it in the other form. */
const forms = (word: string): string[] => [
  word,
  `${word}s`,
  `${word}es`,
  word.replace(/y$/, "ies"),
  ...(/[^s]s$/.test(word) ? [word.slice(0, -1)] : []),
];

type Spot = { key: string; word: string; means: string; box: Box; line: number };

/** "Still" inside "still life", or "native" inside "non-native", belongs to the longer one. */
const ownWords = (spots: Spot[]): Spot[] =>
  spots.filter(
    ({ key, box }) =>
      !spots.some(
        (o) =>
          o.key !== key &&
          o.box.width > box.width + 1 &&
          Math.abs(o.box.top - box.top) < 4 &&
          o.box.left <= box.left + 1 &&
          o.box.left + o.box.width >= box.left + box.width - 1
      )
  );

export function MeaningButtons({
  pane,
  meanings,
  at,
}: {
  pane(): HTMLElement | null;
  meanings: Guide["meanings"];
  /** Changes when the words have moved, or other ones stand in the blank. */
  at: string;
}) {
  const [spots, setSpots] = useState<Spot[]>([]);
  const [open, setOpen] = useState<(Spot & { at: DOMRect }) | null>(null);
  useLayoutEffect(() => {
    const el = pane();
    if (!el) return;
    setSpots(
      ownWords(
        meanings.flatMap(({ word, means }) => {
          // a word of the answer in the blank has the line of the answer under it, not one more; it can be
          // tapped in the choice
          const found = (words: string, where: (typeof PLACES)[number]) =>
            rangesOf(el, { in: where, words }).filter(
              (r) => !r.startContainer.parentElement?.closest("[data-blank-fill]")
            );
          const words =
            forms(plain(word)).find((f) => PLACES.some((where) => found(f, where).length)) ??
            plain(word);
          return PLACES.flatMap((where) => {
            // a phrase that runs onto a second line is underlined on both
            const boxes = linesOf(el, found(words, where));
            return boxes.map((box, line) => ({ key: `${where}-${word}`, word, means, box, line }));
          });
        })
      )
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the pane is the same one for as long as this is
  }, [meanings, at]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (e.target instanceof Element && e.target.closest("[data-meaning]")) return;
      setOpen(null);
    };
    const on = ["pointerdown", "keydown", "scroll"] as const;
    on.forEach((type) => addEventListener(type, away, true));
    return () => on.forEach((type) => removeEventListener(type, away, true));
  }, [open]);
  return (
    <>
      {spots.map((s) => (
        <button
          key={`${s.key}-${s.line}`}
          type="button"
          // one button for a screen reader and for the Tab key, however many lines
          tabIndex={s.line ? -1 : undefined}
          aria-hidden={s.line ? true : undefined}
          data-meaning=""
          className={styles.word}
          style={{ left: s.box.left, top: s.box.top, width: s.box.width, height: s.box.height }}
          aria-expanded={open?.key === s.key}
          aria-label={`${plain(s.word)}: what it means`}
          onClick={(e) => {
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            setOpen(open?.key === s.key ? null : { ...s, at: rect });
          }}
        />
      ))}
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
            <b>
              <MathText text={open.word} />
            </b>
            <span>
              <MathText text={open.means} />
            </span>
          </div>,
          document.body
        )}
    </>
  );
}
