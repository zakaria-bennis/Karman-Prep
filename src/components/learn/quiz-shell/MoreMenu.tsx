"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { preferenceKey, savePreference, useQuizAnimations } from "../quiz/QuizTools";
import styles from "./more.module.css";
import shell from "./quiz-shell.module.css";
import { MoreIcon } from "./icons";
import { BarButton } from "./TopBar";
import { SPRING, useShellMotion } from "./motion";
import { REPORT_REASONS } from "@/lib/quiz/report-reasons";

export const TEXT_SIZES = [100, 125, 150, 175, 200] as const;

/** Every shortcut, grouped (founder, 2026-11-08: "flesh them out"). Keys are shown as key caps. */
type Shortcut = { keys: string[]; does: string; math?: true };
const SHORTCUT_GROUPS: { title: string; items: Shortcut[] }[] = [
  {
    title: "Answer",
    items: [
      { keys: ["A", "B", "C", "D"], does: "Pick an answer" },
      { keys: ["↑", "↓"], does: "Go from answer to answer" },
      { keys: ["X"], does: "Cross out the answer in focus, or bring it back" },
      { keys: ["Enter"], does: "Submit, then Next" },
      { keys: ["←", "→"], does: "Back and Next" },
    ],
  },
  {
    title: "Tools",
    items: [
      { keys: ["P"], does: "Pencil on or off" },
      { keys: ["E"], does: "Eraser" },
      { keys: ["H"], does: "Highlighter on or off" },
      { keys: ["C"], does: "Calculator, when you type the answer", math: true },
      { keys: ["R"], does: "Reference sheet", math: true },
      { keys: ["Esc"], does: "Close a menu, then put the pencil or highlighter away" },
    ],
  },
  {
    title: "Your page",
    items: [
      { keys: ["S"], does: "Bookmark" },
      { keys: ["⌘ or Ctrl", "Z"], does: "Undo ink" },
      { keys: ["⌘ or Ctrl", "Shift", "Z"], does: "Redo ink" },
      { keys: ["+", "−"], does: "Bigger or smaller text" },
      { keys: ["?"], does: "Show this list" },
    ],
  },
];

/** Text size, animations, report a problem, shortcuts (spec: More menu).
 *  Exit is in the bar. */
export function MoreMenu({
  textSize,
  onTextSize,
  onReport,
  onShortcuts,
  onOpenChange,
  active,
}: {
  textSize: number;
  onTextSize(size: number): void;
  onReport?(note: string): Promise<unknown>;
  /** Opens the list of keyboard shortcuts, a pop-up of its own. */
  onShortcuts(): void;
  /** The menu opened or closed: the bar marks More as the tool in use while it is open. */
  onOpenChange?(open: boolean): void;
  active?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<"menu" | "report">("menu");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reason, setReason] = useState<(typeof REPORT_REASONS)[number] | null>(null);
  const [sending, setSending] = useState(false);
  const [pressing, setPressing] = useState(false);
  const told = useRef(onOpenChange);
  useEffect(() => {
    told.current = onOpenChange;
  }, [onOpenChange]);
  useEffect(() => told.current?.(open), [open]);
  const animations = useQuizAnimations();
  const { reduced } = useShellMotion();
  const box = useRef<HTMLDivElement>(null);
  const finePointer =
    typeof window !== "undefined" && window.matchMedia?.("(pointer: fine)").matches;
  useEffect(() => {
    if (!open) return;
    // a press outside, or the keyboard gone past its end: it does not stay open over the question
    const close = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    // wherever the keyboard is (Safari on a Mac does not focus a pressed button), and first: the same
    // Escape does not also put the pencil or the highlighter away
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      // what the keyboard was on goes with the menu: back to its button
      if (box.current?.contains(document.activeElement))
        box.current.querySelector("button")?.focus();
      setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);
  // the form takes the menu's place: the keyboard goes on in it
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (open && panel === "report") form.current?.querySelector("button")?.focus();
  }, [open, panel]);
  const i = TEXT_SIZES.indexOf(textSize as (typeof TEXT_SIZES)[number]);

  return (
    <div ref={box} className={styles.anchor}>
      <BarButton
        icon={<MoreIcon />}
        word="More"
        hover="lines"
        active={active}
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          setPanel("menu");
          setSent(false);
        }}
      />
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="More"
            className={`${styles.menu} ${shell.glass}`}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={reduced ? { duration: 0.15 } : SPRING}
          >
            {panel === "menu" && (
              <>
                <div className={styles.row}>
                  <span id="quiz-text-size">Text size</span>
                  <div className={styles.stepper} role="group" aria-labelledby="quiz-text-size">
                    <button
                      type="button"
                      className={shell.tool}
                      aria-label="Smaller text"
                      // never disabled: that drops the keyboard to the page, where Enter means Next
                      aria-disabled={i <= 0 || undefined}
                      onClick={() => i > 0 && onTextSize(TEXT_SIZES[i - 1])}
                    >
                      A−
                    </button>
                    <output aria-live="polite">{textSize}%</output>
                    <button
                      type="button"
                      className={shell.tool}
                      aria-label="Larger text"
                      aria-disabled={i >= TEXT_SIZES.length - 1 || undefined}
                      onClick={() => i < TEXT_SIZES.length - 1 && onTextSize(TEXT_SIZES[i + 1])}
                    >
                      A+
                    </button>
                  </div>
                </div>
                <label className={styles.row}>
                  <span>Question animations</span>
                  <input
                    type="checkbox"
                    role="switch"
                    className={styles.switch}
                    checked={animations}
                    onChange={(e) => savePreference(preferenceKey, e.target.checked)}
                  />
                </label>
                {onReport && (
                  <button type="button" className={styles.item} onClick={() => setPanel("report")}>
                    <span>Report a problem</span>
                    <span className={`${styles.itemArt} ${styles.marks}`} aria-hidden="true">
                      <i>?</i>
                      <i>?</i>
                      <i>?</i>
                    </span>
                  </button>
                )}
                {finePointer && (
                  <button
                    type="button"
                    className={styles.item}
                    onClick={() => {
                      // the key is seen going down and up, then the list opens
                      if (pressing) return;
                      setPressing(true);
                      setTimeout(
                        () => {
                          setPressing(false);
                          // the list gives the keyboard back to More when it closes
                          box.current?.querySelector("button")?.focus();
                          setOpen(false);
                          onShortcuts();
                        },
                        reduced ? 0 : 300
                      );
                    }}
                  >
                    <span>Keyboard shortcuts</span>
                    <span className={styles.itemArt} aria-hidden="true">
                      <span className={styles.fnKey} data-pressed={pressing || undefined}>
                        fn
                      </span>
                    </span>
                  </button>
                )}
              </>
            )}
            {panel === "report" &&
              (sent ? (
                <div className={styles.done} role="status">
                  <p>Thanks. We will check this question and fix it if something is wrong.</p>
                  <button type="button" className={shell.tool} onClick={() => setOpen(false)}>
                    Back to the question
                  </button>
                </div>
              ) : (
                <form
                  ref={form}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const text = [reason, note.trim()].filter(Boolean).join(": ");
                    if (!text || !onReport || sending) return;
                    setFailed(false);
                    setSending(true);
                    onReport(text)
                      .then(
                        () => {
                          setSent(true);
                          setNote("");
                          setReason(null);
                        },
                        () => setFailed(true)
                      )
                      .finally(() => setSending(false));
                  }}
                >
                  <p className={styles.label} id="quiz-report-reason">
                    What is wrong with this question?
                  </p>
                  <div
                    data-report-reasons
                    className={styles.reasons}
                    role="group"
                    aria-labelledby="quiz-report-reason"
                  >
                    {REPORT_REASONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={styles.reason}
                        aria-pressed={reason === r}
                        onClick={() => setReason(reason === r ? null : r)}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                  <label className={styles.label} htmlFor="quiz-report">
                    {reason === "Something else"
                      ? "Tell us what you saw"
                      : "Anything to add? (optional)"}
                  </label>
                  <textarea
                    id="quiz-report"
                    className={styles.text}
                    rows={3}
                    maxLength={1800}
                    required={reason === "Something else" || !reason}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  {failed && (
                    <p role="alert" className={styles.done}>
                      That did not send. Try again.
                    </p>
                  )}
                  <div className={styles.actions}>
                    <button type="button" className={shell.tool} onClick={() => setPanel("menu")}>
                      Back
                    </button>
                    <button
                      type="submit"
                      className={shell.tool}
                      disabled={sending || (!reason && !note.trim())}
                    >
                      {sending ? "Sending…" : "Send report"}
                    </button>
                  </div>
                </form>
              ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Every keyboard shortcut, for the pop-up the "?" key and the More menu open. */
export function ShortcutsList({ math }: { math: boolean }) {
  return (
    <div data-key-groups="">
      {SHORTCUT_GROUPS.map((g) => (
        <section key={g.title} className={styles.keyGroup}>
          <h3 className={styles.keyTitle}>{g.title}</h3>
          <dl className={styles.keys}>
            {g.items
              .filter((it) => math || !it.math)
              .map((it) => (
                <div key={it.does}>
                  <dt>
                    {it.keys.map((k) => (
                      <kbd key={k} className={styles.kbd}>
                        {k}
                      </kbd>
                    ))}
                  </dt>
                  <dd>{it.does}</dd>
                </div>
              ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
