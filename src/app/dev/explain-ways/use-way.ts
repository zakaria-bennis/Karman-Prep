"use client";
// Where the student is in the explanation: which part of it is in hand, and so what the question shows.
import { useState } from "react";
import type { Lesson, Stop } from "./content";

export function useWay(lesson: Lesson, picked: string) {
  const { correct } = lesson.sample;
  const right = picked === correct;
  /** 0 is why a choice is wrong; the rest solve it. It opens with its first part already lit, so the
   *  tie between the words and the question is seen before anything is tapped. */
  const [stop, setStop] = useState(right ? 1 : 0);
  const [letter, setLetter] = useState(right ? "" : picked);
  const [touched, setTouched] = useState(false);

  const go = (to: number) => {
    setTouched(true);
    setStop(to);
  };
  const about = (l: string) => {
    if (l !== correct) setLetter(l);
    go(l === correct ? lesson.stops.length : 0);
  };
  const now: Partial<Stop> = stop === 0 ? (lesson.wrong[letter]?.at ?? {}) : lesson.stops[stop - 1];
  return { lesson, right, stop, letter, now, bad: stop === 0, touched, go, about };
}
export type Way = ReturnType<typeof useWay>;
