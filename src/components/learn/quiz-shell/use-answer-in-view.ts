"use client";
// Graded, a question gives some of its width to the explanation: its lines wrap, and on a narrow screen its two panes
// become one, the passage above the question (use-panes.ts). The page comes down to the answers then, so what was
// right is on screen without a scroll; a question that fits stays where it is.
import { useEffect, useRef, type RefObject } from "react";

export function useAnswerInView(
  area: RefObject<HTMLElement | null>,
  questionKey: string,
  graded: boolean,
  reduced: boolean
) {
  const before = useRef({ questionKey, graded });
  useEffect(() => {
    const was = before.current;
    before.current = { questionKey, graded };
    if (!graded || was.graded || was.questionKey !== questionKey) return;
    let frame = 0;
    let width = 0;
    let still = 0;
    // the question draws in to the left first (quiz-shell.module.css, .frame): its lines are set when it stands still
    const settle = () => {
      const scroll = area.current?.querySelector(
        "[data-quiz-page='one'], [data-quiz-page='right']"
      )?.parentElement;
      if (!scroll) return;
      still = scroll.clientWidth === width ? still + 1 : 0;
      width = scroll.clientWidth;
      if (still < 6) return void (frame = requestAnimationFrame(settle));
      const words = scroll.querySelector("[data-ink-block='stem']");
      const column = scroll.querySelector("[data-quiz-column]");
      if (!words || !column) return;
      const top = scroll.getBoundingClientRect().top - scroll.scrollTop;
      const foot = column.getBoundingClientRect().bottom - top + 24 - scroll.clientHeight;
      const head = words.getBoundingClientRect().top - top - 24;
      const to = Math.min(head, foot);
      if (to > scroll.scrollTop)
        scroll.scrollTo({ top: to, behavior: reduced ? "auto" : "smooth" });
    };
    frame = requestAnimationFrame(settle);
    return () => cancelAnimationFrame(frame);
  }, [area, questionKey, graded, reduced]);
}
