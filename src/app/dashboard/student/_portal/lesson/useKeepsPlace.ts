import { useEffect, type RefObject } from "react";
import { usesKeys } from "../keepFocus";

const REACH = "button:not(:disabled), [tabindex='0']";

/** The keyboard's place among a step's pieces. A piece that is placed flies off its button, and one that was wrong cannot
 *  be pressed again: the focus fell on nothing, and the next Tab was Close (found 2027-01-01). It goes to the piece that
 *  stands there now; while none can be pressed (a wrong one is on its way back) the step itself holds it. */
export function useKeepsPlace(
  card: RefObject<HTMLElement | null>,
  piece: RefObject<HTMLElement | null>
) {
  useEffect(() => {
    const [step, pieces] = [card.current, piece.current];
    if (!step || !pieces) return;
    /** The place of the last piece that had the focus, until the keyboard leaves the pieces by itself. */
    let at = -1;
    let frame = 0;
    const all = () => [...pieces.querySelectorAll<HTMLElement>("button, [role='button']")];
    const took = (e: FocusEvent) => {
      if (e.target === step) return;
      at = all().indexOf(e.target as HTMLElement);
    };
    const look = () => {
      const on = document.activeElement;
      const lost = !on || on === document.body || on === step || on.matches(":disabled");
      if (at < 0 || !lost || !usesKeys()) return;
      const can = [...pieces.querySelectorAll<HTMLElement>(REACH)];
      const now = all();
      // the one in its place, else the next one on, else the last
      const to = can.find((el) => now.indexOf(el) >= at) ?? can.at(-1) ?? step;
      if (to !== on) to.focus({ preventScroll: true });
    };
    const seen = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(look);
    });
    seen.observe(pieces, { childList: true, subtree: true, attributeFilter: ["disabled"] });
    step.addEventListener("focusin", took);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      step.removeEventListener("focusin", took);
    };
  }, [card, piece]);
}
