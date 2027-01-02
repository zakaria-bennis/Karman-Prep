// A double tap on the quiz's Finish: its second tap fell on the ending that had just appeared, on "Next", and the result
// was gone before anyone saw it. A finger or a mouse does nothing in the ending's first moment; the keyboard's Enter is
// held by GoButton and hold-focus already.
import { useEffect } from "react";

export const LATE_MS = 700;

export function useLateTap() {
  useEffect(() => {
    const until = Date.now() + LATE_MS;
    const late = (e: MouseEvent) => {
      if (Date.now() >= until) return document.removeEventListener("click", late, true);
      // 0: pressed by the keyboard, or by a script
      if (e.detail === 0) return;
      e.preventDefault();
      e.stopPropagation();
    };
    document.addEventListener("click", late, true);
    return () => document.removeEventListener("click", late, true);
  }, []);
}
