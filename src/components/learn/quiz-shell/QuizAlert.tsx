// What went wrong while a quiz was sent, said the same way by every quiz: under the question, and under
// the squares of "Check your work", where a section is submitted.
import { useEffect, useRef, useState } from "react";
import { prefersStill } from "@/lib/painting/motion";

export const NOT_SENT = "We could not reach Karman. Check your connection and try again.";

/** The same question was answered on another page or device first: that answer was graded and is the one shown. */
export const ANSWERED_ELSEWHERE =
  "You already answered this question on another page or device. That first answer counts.";

/** On a phone the choices often fill more than the screen, so the message brings itself into sight: when it
 *  appears, and again each time the same send fails (`tries`). */
export function QuizAlert({ text, tries }: { text: string | null; tries?: number }) {
  const box = useRef<HTMLParagraphElement>(null);
  const said = text === null ? null : `${tries ?? 0} ${text}`;
  // the connection came back after this was said: "check your connection" is no longer true
  const [healed, setHealed] = useState<string | null>(null);
  useEffect(() => {
    if (!text) return;
    const reduced = prefersStill();
    box.current?.scrollIntoView?.({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
    if (text !== NOT_SENT) return;
    const back = () => setHealed(said);
    window.addEventListener("online", back);
    return () => {
      window.removeEventListener("online", back);
      setHealed(null);
    };
  }, [text, tries, said]);
  return text && healed !== said ? (
    <p
      ref={box}
      role="alert"
      className="mt-4 scroll-mb-32 rounded-xl border border-error p-4 text-sm leading-relaxed"
    >
      {text}
    </p>
  ) : null;
}
