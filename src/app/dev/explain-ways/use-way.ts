"use client";
// Where the student is in the explanation: which part of it is in hand, and so what the question shows.
import { useState } from "react";
import type { Lesson, Stop } from "./types";

export function useWay(lesson: Lesson, picked: string) {
  const { correct } = lesson.sample;
  const right = picked === correct;
  /** 0 is why a choice is wrong; the rest solve it. It opens with its first part already lit, so the
   *  tie between the words and the question is seen before anything is tapped. */
  const [stop, setStop] = useState(right ? 1 : 0);
  const [letter, setLetter] = useState(right ? "" : picked);
  const [touched, setTouched] = useState(false);

  /** The calculator's line in hand, from 1: its phrase of the question is colored while it is typed. */
  const [line, setLine] = useState(0);

  const go = (to: number) => {
    setLine(0);
    setTouched(true);
    setStop(to);
  };
  const about = (l: string) => {
    if (l !== correct) setLetter(l);
    go(l === correct ? lesson.stops.length : 0);
  };
  const typed = line ? lesson.calculator?.[line - 1] : undefined;
  const now: Partial<Stop> = typed?.tint
    ? { tint: typed.tint }
    : stop === 0
      ? (lesson.wrong[letter]?.at ?? {})
      : lesson.stops[stop - 1];
  /** What was colored a step ago: only what is new since then is brought into view. */
  const was = stop > 1 ? lesson.stops[stop - 2].tint : undefined;
  return { lesson, right, stop, letter, now, was, bad: stop === 0, touched, go, about, setLine };
}
export type Way = ReturnType<typeof useWay>;
