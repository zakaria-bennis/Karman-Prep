import { useEffect, type RefObject } from "react";
import { holdFocus } from "./hold-focus";

/** The portal's menu steps away while a quiz has the screen, and nothing behind it scrolls or takes the keyboard. */
export function useScreenTaken(layer: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const doc = document.documentElement;
    doc.setAttribute("data-quiz-up", "");
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const release = holdFocus(layer.current);
    return () => {
      doc.removeAttribute("data-quiz-up");
      document.body.style.overflow = overflow;
      release();
    };
  }, [layer]);
}
