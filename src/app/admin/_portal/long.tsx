"use client";

// A field that holds so many letters. The browser's own limit (maxLength) cut a longer text without a word when it was
// pasted in, so the end of a note was lost: here every word stays, and the field says how many are too many. The
// action refuses one that is too long, with the same words.
import type { ComponentPropsWithRef } from "react";
import ui from "./admin.module.css";

/** Saved without the spaces around it, so counted without them too. */
const over = (words: string, most: number) => words.trim().length - most;
export const tooLong = (words: string, most: number) => over(words, most) > 0;

/** Nothing until the field is nearly full. */
export function Room({ words, most }: { words: string; most: number }) {
  const by = over(words, most);
  const say = (n: number) => n.toLocaleString("en-US");
  if (by <= -most / 10) return null;
  return (
    <small role="status" className={by > 0 ? ui.error : ui.note}>
      {by > 0
        ? `${say(by)} ${by === 1 ? "letter" : "letters"} too many. It holds ${say(most)}.`
        : `${say(most + by)} of ${say(most)} letters.`}
    </small>
  );
}

type Field<T extends "textarea" | "input"> = Omit<
  ComponentPropsWithRef<T>,
  "maxLength" | "value"
> & { value: string; most: number };

export const LongText = ({ most, ...field }: Field<"textarea">) => (
  <>
    <textarea {...field} aria-invalid={tooLong(field.value, most) || undefined} />
    <Room words={field.value} most={most} />
  </>
);
export const LongLine = ({ most, ...field }: Field<"input">) => (
  <>
    <input {...field} aria-invalid={tooLong(field.value, most) || undefined} />
    <Room words={field.value} most={most} />
  </>
);
