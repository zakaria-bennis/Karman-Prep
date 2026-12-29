"use client";

// Which of a few screens lying on one another is up, for the SAT Program page's portal pictures (OpeningScreens.tsx,
// PortalWeeks.tsx). The first is in the page as it arrives; the others are fetched once the page has loaded, or at the
// first press. A screen that is still on its way leaves the last one up, so nothing goes blank.
import { useCallback, useEffect, useRef, useState } from "react";

export function useShown<T extends HTMLElement>() {
  const [at, setAt] = useState(0);
  const [up, setUp] = useState(0);
  const [rest, setRest] = useState(false);
  const box = useRef<T>(null);

  useEffect(() => {
    let wait: ReturnType<typeof setTimeout>;
    const ready = () => (wait = setTimeout(() => setRest(true), 600));
    if (document.readyState === "complete") ready();
    else window.addEventListener("load", ready, { once: true });
    return () => {
      clearTimeout(wait);
      window.removeEventListener("load", ready);
    };
  }, []);

  useEffect(() => {
    if (at === up) return;
    let live = true;
    const show = () => live && setUp(at);
    // of its day and night, laptop and phone pictures, the ones this page draws that are not here yet
    const missing = [
      ...(box.current?.querySelectorAll<HTMLImageElement>(`img[data-screen="${at}"]`) ?? []),
    ].filter((img) => img.offsetWidth > 0 && !img.complete);
    if (!missing.length) show();
    else {
      // one that waits for its place on screen would never arrive
      for (const img of missing) img.loading = "eager";
      Promise.all(missing.map((img) => img.decode())).then(show, show);
    }
    return () => {
      live = false;
    };
  }, [at, up]);

  const press = useCallback((i: number) => {
    setRest(true);
    setAt(i);
  }, []);
  return {
    box,
    /** The one pressed. */
    at,
    /** The one on show: the pressed one, as soon as its pictures are here. */
    up,
    /** Whether the others may be fetched. */
    rest,
    press,
  };
}
