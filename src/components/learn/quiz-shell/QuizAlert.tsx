// What went wrong while a quiz was sent, said the same way by every quiz: under the question, and under
// the squares of "Check your work", where a section is submitted.
import { useEffect, useRef } from "react";
import { prefersStill } from "@/lib/painting/motion";

export const NOT_SENT = "We could not reach Karman. Check your connection and try again.";

/** On a phone the choices often fill more than the screen, so the message brings itself into sight: when it
 *  appears, and again each time the same send fails (`tries`). */
export function QuizAlert({ text, tries }: { text: string | null; tries?: number }) {
  const box = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!text) return;
    const reduced = prefersStill();
    box.current?.scrollIntoView?.({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }, [text, tries]);
  return text ? (
    <p
      ref={box}
      role="alert"
      className="mt-4 scroll-mb-32 rounded-xl border border-error p-4 text-sm leading-relaxed"
    >
      {text}
    </p>
  ) : null;
}
