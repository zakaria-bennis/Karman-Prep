"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ANSWER_BOX_ID, standingNote, typeAnswer, type Typed } from "@/lib/quiz/answer-box";
import styles from "./pane.module.css";

/** Where a phone's keys are put: low on the screen, just above the bottom bar (QuizShell). */
export const KEYS_SLOT_ID = "quiz-keys-slot";

/** A phone's dial: three across, the numbers where thumbs expect them. */
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "/"];
/** What the SAT takes in a typed answer, said inside the box until typing starts; short enough
 *  for a phone's box. */
const HINT = "Type a number, decimal or fraction";
/** A typed answer for grid-in math: one rounded box. "Your answer" sits inside it and rises to
 *  the top right when the box is used; what may be typed is said inside the box until typing
 *  starts (founder, 2026-11-17). On a phone or a tablet the box has keys of its own, low on the
 *  screen where thumbs are, and the device's own keyboard stays down; a desktop types with its
 *  keyboard and shows no keys. */
export function NumericEntry({
  value,
  onChange,
  locked,
  verdict,
  say = null,
  onTyped,
}: {
  value: string;
  onChange(v: string): void;
  locked: boolean;
  verdict: "correct" | "wrong" | null;
  /** The quiz's own word on what was sent, or on how a graded answer was typed. */
  say?: string | null;
  /** What was typed, with what did not fit. */
  onTyped?(typed: Typed): void;
}) {
  // a phone or a tablet held in the hand: known once the page is in the browser
  const [touch, setTouch] = useState(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  // The keys are up while the box is in use. A real tap anywhere else (a press and a lift in one
  // place; a scroll is not one) puts them down again.
  const [up, setUp] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!up) return;
    let from: { x: number; y: number; t: number } | null = null;
    const inside = (target: EventTarget | null) =>
      target instanceof Element && !!target.closest("[data-answer-box], [data-answer-keys]");
    const down = (e: PointerEvent) => {
      from = inside(e.target) ? null : { x: e.clientX, y: e.clientY, t: e.timeStamp };
    };
    const lift = (e: PointerEvent) => {
      const start = from;
      from = null;
      if (!start) return;
      const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
      if (moved > 10 || e.timeStamp - start.t > 500) return; // a scroll or a long press
      setUp(false);
      box.current?.blur();
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointerup", lift, true);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointerup", lift, true);
    };
  }, [up]);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const coarse = window.matchMedia("(pointer: coarse)");
    const set = () => {
      setTouch(coarse.matches);
      setSlot(document.getElementById(KEYS_SLOT_ID));
    };
    set();
    coarse.addEventListener("change", set);
    return () => coarse.removeEventListener("change", set);
  }, []);
  // What the last key left out, and what the box says about it. It holds only for the answer it was
  // said of: an answer that changed from outside starts afresh.
  const [last, setLast] = useState<Typed>({ value, rest: "", note: null });
  const mine = !locked && last.value === value ? last : null;
  const note = mine?.note ?? say ?? (locked ? null : standingNote(value));
  const read = (raw: string) => {
    const typed = typeAnswer(mine ?? { value, rest: "" }, raw);
    setLast(typed);
    onTyped?.(typed);
    onChange(typed.value);
  };
  const type = (key: string) => {
    if (locked) return;
    // a press is felt where the device can buzz (Android)
    navigator.vibrate?.(8);
    read(key === "back" ? value.slice(0, -1) : value + key);
  };
  // "7/2" as it is typed: an optional minus, the top, the bar, the bottom
  const fraction = /^(-?)(\d*)\/(\d*)$/.exec(value);
  // While the keys are up, the foot of the box stays over them: as they rise (a slow phone takes its time), and when
  // the quiz's words or a fraction's two lines make the box taller.
  useEffect(() => {
    const whole = box.current?.closest("[data-answer-box]");
    const pane = whole?.closest("[data-quiz-scroll]");
    if (!up || !whole || !pane || typeof ResizeObserver === "undefined") return;
    const sizes = new ResizeObserver(() => whole.scrollIntoView({ block: "nearest" }));
    sizes.observe(pane);
    sizes.observe(whole);
    return () => sizes.disconnect();
  }, [up]);
  const key = (label: string, name: string, press: string, wide = false) => (
    <button
      key={press}
      type="button"
      className={styles.key}
      data-wide={wide || undefined}
      aria-label={name}
      // the box keeps the cursor: a key never takes it away
      onPointerDown={(e) => e.preventDefault()}
      onClick={() => type(press)}
    >
      {label}
    </button>
  );
  const keys = (
    <AnimatePresence>
      {touch && !locked && up && (
        <motion.div
          key="keys"
          data-answer-keys=""
          className={styles.keys}
          role="group"
          aria-label="Number keys"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 38 }}
          style={{ overflow: "hidden" }}
        >
          {KEYS.map((k) => key(k, k === "/" ? "fraction bar" : k === "." ? "point" : k, k))}
          {key("−", "minus", "-")}
          {key("⌫", "Delete", "back", true)}
        </motion.div>
      )}
    </AnimatePresence>
  );
  return (
    <>
      <div
        className={`${styles.numeric} ${verdict === "correct" ? styles.correct : verdict === "wrong" ? styles.wrong : ""}`}
        data-filled={value ? "" : undefined}
        data-fraction={fraction ? "" : undefined}
        data-answer-box=""
      >
        <label htmlFor={ANSWER_BOX_ID} className={styles.numericLabel}>
          Your answer
        </label>
        <div className={styles.numericField}>
          <input
            id={ANSWER_BOX_ID}
            ref={box}
            className={styles.numericInput}
            onFocus={(e) => {
              setUp(true);
              // the keys take room at the bottom: once they are up, the box is brought to the foot
              // of what is left, so as much of the question as fits shows over it
              const box = e.currentTarget;
              window.setTimeout(
                () => box.scrollIntoView({ block: "end", behavior: "smooth" }),
                260
              );
            }}
            // with keys of its own on screen, the device's keyboard is never called up
            inputMode={touch ? "none" : "decimal"}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={HINT}
            value={value}
            readOnly={locked}
            aria-invalid={verdict === "wrong" || undefined}
            aria-describedby="quiz-numeric-verdict quiz-numeric-note"
            onChange={(e) => read(e.target.value)}
          />
          {fraction && (
            // a fraction is shown as one: the top over the bottom, with the bar between
            <span className={styles.fraction} aria-hidden="true">
              {fraction[1] && <span>−</span>}
              <span className={styles.stack}>
                <span>{fraction[2] || "\u00a0"}</span>
                <span>{fraction[3] || "\u00a0"}</span>
              </span>
              {!locked && <i className={styles.caret} />}
            </span>
          )}
        </div>
        <span id="quiz-numeric-verdict" className="sr-only">
          {verdict === "correct"
            ? "Correct answer."
            : verdict === "wrong"
              ? "Your answer is wrong."
              : ""}
        </span>
        <p id="quiz-numeric-note" role="status" className={styles.numericNote}>
          {note}
        </p>
      </div>
      {slot ? createPortal(keys, slot) : keys}
    </>
  );
}
