"use client";

// What every kind of step shares: how it tells the player what happened, the springs, and the tile.
import { motion, type Transition } from "framer-motion";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import type { Rich } from "@/lib/lessons/types";
import { mathInWords } from "@/lib/quiz/math-words";
import { useStill } from "@/lib/painting/useStill";
import { buzz } from "../../buzz";
import { POP, SLIDE, STILL } from "../../shellMotion";
import { LessonText } from "../LessonText";
import { plainOf } from "../words";
import s from "./steps.module.css";

/** What a step is given. It calls `right` once, when it is done, and `wrong` as often as needed. */
export interface StepProps<T> {
  step: T;
  /** It is done: `text` replaces the step's own reason, when it has a better one. */
  right(text?: Rich): void;
  wrong(text: Rich): void;
  /** Something worth saying half way. */
  say(text: Rich): void;
}

/** How long a wrong piece stays, red, before it goes back. */
export const HOLD = 620;

/** A wrong piece shakes its head: quick, then less, then still. */
export const SHAKE = { x: [0, -9, 8, -6, 4, -2, 0] };
const SHAKING: Transition = { duration: 0.42, ease: "easeOut" };

/** The springs, or nothing at all when the student wants things still. */
export function useSprings() {
  const still = useStill();
  return still
    ? { still, slide: STILL, pop: STILL, shake: STILL as Transition }
    : { still, slide: SLIDE, pop: POP, shake: SHAKING };
}

/** Timers that stop when the step leaves the screen. */
export function useLater() {
  const all = useRef(new Set<number>());
  useEffect(() => {
    const timers = all.current;
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);
  return useCallback((ms: number, then: () => void) => {
    const t = window.setTimeout(() => {
      all.current.delete(t);
      then();
    }, ms);
    all.current.add(t);
  }, []);
}

/** A small tap in the hand for a right or a wrong answer. */
export const feel = (ok: boolean) => buzz(ok ? 14 : 28);

/** A mark needs more size than a word to be seen and held. */
export const isMark = (text: string) => /^[.,;:?!()\u2013\u2014'\u2019-]{1,2}$/.test(text);

/** What a tile reads as. The tile for no mark at all has words. */
export function Face({ text }: { text: Rich }) {
  return text === "" ? <span className={s.none}>No mark</span> : <LessonText text={text} display />;
}

const SPOKEN: Record<string, string> = {
  "": "No mark",
  ".": "Period",
  ",": "Comma",
  ";": "Semicolon",
  ":": "Colon",
  "?": "Question mark",
  "\u2014": "Dash",
  "(": "Opening parenthesis",
  ")": "Closing parenthesis",
  "'s": "Apostrophe s",
  "s'": "s apostrophe",
};
/** A mark by its name, and a piece with math in it in words: a button's name leaves typeset math out, so an answer
 *  of only math was silent. Undefined when it reads well as it stands. */
export const spoken = (text: string): string | undefined =>
  SPOKEN[text] ?? mathInWords(text.replace(/\*\*|<\/?[a-z]+>/g, "")) ?? undefined;
const MARKS: [RegExp, string][] = [
  [/,/g, " comma"],
  [/;/g, " semicolon"],
  [/:/g, " colon"],
  [/\./g, " period"],
  [/\?/g, " question mark"],
  [/\s*[—–]\s*/g, " dash "],
  [/\(/g, "open parenthesis "],
  [/\)/g, " close parenthesis"],
  [/['’]/g, " apostrophe "],
];
const lettersOf = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
/** One of several answers by its name. Two that differ only by a mark sound the same to who listens, so these say it:
 *  "frost semicolon the". Undefined when it reads well as it stands. */
export function toldApart(all: readonly string[], i: number): string | undefined {
  const plain = all.map(plainOf);
  const twin = plain.some(
    (t, k) => k !== i && lettersOf(t) && lettersOf(t) === lettersOf(plain[i])
  );
  // a few words with a mark at their head or inside are an answer about the mark: ", so", "noon, then"
  const short =
    plain[i].trim().split(/\s+/).length <= 4 && /^[,;:.—–]|[,;:.—–]\s+\S/.test(plain[i]);
  if ((!twin && !short) || all[i].includes("$") || SPOKEN[all[i]]) return spoken(all[i]);
  return marksInWords(plain[i]);
}
/** "lunch," as "lunch comma". */
export const marksInWords = (text: string) =>
  MARKS.reduce((t, [mark, word]) => t.replace(mark, word), text)
    .replace(/\s+/g, " ")
    .trim();
/** A piece in words, whatever it holds. */
export const inWords = (text: string): string => spoken(text) ?? plainOf(text);

/** A tile that is picked by a tap, by dragging it to `target`, or by its number on the keyboard. Its place
 *  in the row is kept while it is away. */
export function Tile({
  text,
  id,
  away,
  spent,
  disabled,
  number,
  onPick,
  target,
  children,
  said,
}: {
  text: Rich;
  /** Its name, where its text alone would not tell it from the others. */
  said?: string;
  /** Shared with the piece it turns into, so it flies there. */
  id: string;
  /** It is somewhere else now: only its place is drawn. */
  away?: boolean;
  /** Tried and wrong. */
  spent?: boolean;
  disabled?: boolean;
  /** Its number key, from 1. */
  number?: number;
  onPick(): void;
  /** Where it can be dropped. */
  target?: () => DOMRect | null;
  children?: ReactNode;
}) {
  const { slide, still } = useSprings();
  const moved = useRef(false);
  const face = children ?? <Face text={text} />;
  return (
    <span className={s.spot} data-mark={isMark(text) || undefined}>
      <span className={s.tile} data-ghost="" aria-hidden="true">
        {face}
      </span>
      {!away && (
        <motion.button
          type="button"
          layoutId={id}
          layout="position"
          transition={slide}
          className={s.tile}
          data-spent={spent || undefined}
          data-tile={number}
          disabled={disabled || spent}
          aria-label={said ?? spoken(text)}
          drag={!disabled && !spent && !!target}
          dragSnapToOrigin
          dragElastic={0.18}
          dragMomentum={false}
          whileDrag={{ scale: 1.08, zIndex: 5 }}
          whileTap={still ? undefined : { scale: 0.96 }}
          onPointerDown={() => (moved.current = false)}
          onDragStart={() => (moved.current = true)}
          onDragEnd={(_, info) => {
            const box = target?.();
            if (!box) return;
            const x = info.point.x - window.scrollX;
            const y = info.point.y - window.scrollY;
            const near = 56;
            if (
              x > box.left - near &&
              x < box.right + near &&
              y > box.top - near &&
              y < box.bottom + near
            )
              onPick();
          }}
          onClick={() => !moved.current && onPick()}
        >
          {face}
        </motion.button>
      )}
    </span>
  );
}

/** 1 to 9 press the tile with that number. */
export function useNumberKeys(pick: (index: number) => void, on: boolean) {
  const latest = useRef(pick);
  latest.current = pick;
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !/^[1-9]$/.test(e.key)) return;
      latest.current(Number(e.key) - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [on]);
}
