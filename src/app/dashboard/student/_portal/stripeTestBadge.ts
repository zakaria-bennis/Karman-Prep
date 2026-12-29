import { useEffect, type RefObject } from "react";

/** On a test key Stripe pins its own developer badge to the bottom right of the screen, over
 *  "More ways to pay" on a phone. Customers never see it (it does not exist on a live key); it is
 *  put out of the way here so the sheet can be looked at as they will see it. */
export function useHiddenTestBadge(sheet: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const hide = () => {
      for (const frame of document.querySelectorAll<HTMLElement>("iframe")) {
        if (sheet.current?.contains(frame)) continue;
        const box = frame.getBoundingClientRect();
        const small = box.width > 0 && box.width < 260 && box.height < 90;
        const corner = box.bottom > window.innerHeight - 100 && box.right > window.innerWidth - 300;
        if (small && corner && /stripe/i.test(frame.getAttribute("name") ?? ""))
          frame.style.display = "none";
      }
    };
    const timer = window.setInterval(hide, 400);
    const stop = window.setTimeout(() => window.clearInterval(timer), 8000);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, [sheet]);
}
