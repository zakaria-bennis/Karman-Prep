"use client";
// The quiz's own calculator on a page of the portal, beside a question: a bookmarked question's in the
// Mistake Log (MistakeLogCalculator.tsx), and the one a tutor teaches with (tutor/_portal/TeachTools.tsx).
//
// It is on the quiz's glass: the two wrappers carry the quiz shell's colours and its calculator rules
// and take up no room themselves. It hangs from the page's body, since a pane of frosted glass would
// hold its fixed window inside itself. On a wide screen it takes the place of the list beside the
// question, so it never covers the question; on a phone or a tablet it has the whole screen, with its
// own bar and X.
import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { CalculatorScope, CalculatorTrigger } from "@/components/calculator/CalculatorScope";
import type { makeQuestionKey } from "@/components/calculator/question-key";
import quiz from "@/components/learn/quiz-shell/quiz-shell.module.css";
import styles from "./mistakeLogCalculator.module.css";

export function CalculatorBeside({
  questionKey,
  open,
  onOpenChange,
  remember = false,
  slot,
  place,
}: {
  questionKey: ReturnType<typeof makeQuestionKey>;
  open: boolean;
  onOpenChange(open: boolean): void;
  /** Its work is kept with the question, in this browser. */
  remember?: boolean;
  /** Where the button goes: the open question's tools. */
  slot: HTMLElement;
  /** The pane a docked calculator sits over: the list. */
  place: HTMLElement | null;
}) {
  // where the list is on the screen, kept up with the page while the calculator is open
  const [box, setBox] = useState<CSSProperties | undefined>(undefined);
  useEffect(() => {
    if (!open || !place) return setBox(undefined);
    const measure = () => {
      const r = place.getBoundingClientRect();
      if (r.width === 0) return setBox(undefined);
      const top = Math.max(r.top, 12);
      const bottom = Math.min(r.bottom, window.innerHeight - 12);
      setBox({
        "--calc-x": `${r.left}px`,
        "--calc-y": `${top}px`,
        "--calc-w": `${r.width}px`,
        "--calc-h": `${Math.max(bottom - top, 320)}px`,
      } as CSSProperties);
    };
    measure();
    // the list is under the calculator while it is open: out of sight and out of the tab order
    const shown = place.style.visibility;
    place.style.visibility = "hidden";
    const watch = new ResizeObserver(measure);
    watch.observe(place);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      place.style.visibility = shown;
      watch.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, place]);
  return createPortal(
    <div className={`${quiz.shell} ${styles.plain} ${box ? styles.placed : ""}`} style={box}>
      <div className={`${quiz.frame} ${styles.plain}`}>
        <CalculatorScope
          key={questionKey}
          questionKey={questionKey}
          enabled
          open={open}
          onOpenChange={onOpenChange}
          remember={remember}
          sideToggle={false}
        >
          {createPortal(<CalculatorTrigger />, slot)}
        </CalculatorScope>
      </div>
    </div>,
    document.body
  );
}
