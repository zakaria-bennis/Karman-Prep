"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./quiz-shell.module.css";
import { ChevronIcon } from "./icons";
import { BarButton } from "./TopBar";

/** For a screen reader: which question came on screen. Nothing at first, when the page itself is read. */
function useSaid(words: string) {
  const [said, setSaid] = useState("");
  const before = useRef(words);
  useEffect(() => {
    if (before.current === words) return;
    before.current = words;
    setSaid(words);
  }, [words]);
  return said;
}

/** Back, the question navigator and the one primary button (spec: Bars). */
export function BottomBar({
  index,
  total,
  canBack,
  onBack,
  onOpenNavigator,
  primary,
  centre,
  feedback,
  checking = false,
}: {
  index: number;
  total: number;
  canBack: boolean;
  onBack(): void;
  onOpenNavigator(): void;
  primary: ReactNode;
  centre?: ReactNode;
  feedback?: ReactNode;
  /** "Check your work" is on screen, not a question. */
  checking?: boolean;
}) {
  const said = useSaid(checking ? "Check your work" : `Question ${index + 1} of ${total}`);
  return (
    <footer data-quiz-bar="bottom" className={`${styles.bottomBar} ${styles.glass}`}>
      {feedback}
      <span className={styles.srOnly} aria-live="polite">
        {said}
      </span>
      <BarButton
        flow="row"
        icon={<ChevronIcon dir="left" />}
        word="Back"
        // never disabled: that drops the keyboard to the page, where Enter means Next
        aria-disabled={!canBack || undefined}
        onClick={() => canBack && onBack()}
      />
      <div className={styles.navSlot}>
        {centre ?? (
          <button
            type="button"
            className={styles.counter}
            onClick={onOpenNavigator}
            aria-haspopup="dialog"
          >
            <span>
              Question {index + 1} of {total}
            </span>
            <ChevronIcon dir="up" size={16} />
          </button>
        )}
      </div>
      {primary}
    </footer>
  );
}
