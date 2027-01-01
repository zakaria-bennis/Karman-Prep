// The arrow keys in a list of answers, as in every list of this kind: they go to the next or the last answer and round
// the ends. They only move: an answer is given with Enter or Space, because giving one goes on to the next question.
import type { KeyboardEvent } from "react";

const MOVES: Record<string, number> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
};

export function arrowKeys(e: KeyboardEvent<HTMLElement>) {
  const by = MOVES[e.key];
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')];
  const at = all.indexOf(document.activeElement as HTMLElement);
  if (!by || at < 0) return;
  e.preventDefault();
  all[(at + by + all.length) % all.length].focus();
}
