// The lens: the lit piece of glass under the menu's current item. It is moved by a spring, so a new
// press, or a finger that grabs it, redirects it from wherever it is.
import { animate, useMotionValue, useTransform } from "framer-motion";
import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { SLIDE, STILL, TURN } from "./shellMotion";

interface Slot {
  x: number;
  w: number;
}

export function useLens({
  list,
  rail,
  places,
  turned,
  barW,
  still,
  at,
  items,
}: {
  /** the menu's list, whose rows the lens sits under on the desktop rail */
  list: RefObject<HTMLUListElement | null>;
  rail: boolean;
  /** where every picture of the phone's bar sits (moreBar.ts) */
  places: readonly Slot[];
  turned: boolean;
  barW: number;
  still: boolean;
  /** the lit item's place in `items` */
  at: number;
  items: readonly unknown[];
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const w = useMotionValue(64);
  const left = useTransform([x, w], ([c, width]: number[]) => c - width / 2);
  const placed = useRef(false);
  const spot = useCallback(
    (i: number) => {
      if (!rail) {
        const s = places[i] ?? { x: 0, w: 64 };
        return { x: s.x + s.w / 2, y: 0, w: s.w };
      }
      const li = list.current?.querySelectorAll<HTMLLIElement>("li[data-item]")[i];
      if (!li) return { x: 0, y: 0, w: 64 };
      return { x: 0, y: li.offsetTop, w: li.offsetWidth };
    },
    [rail, places, list]
  );
  /* what the lens last saw, so it knows a turn of the bar from a new page or a new width */
  const was = useRef({ turned, barW });
  /** Sends the lens to item `i`, carrying on at `velocity` when it was thrown there. */
  const send = useCallback(
    (i: number, velocity = 0) => {
      const to = spot(i);
      const swung = was.current.turned !== turned;
      if (was.current.barW !== barW) placed.current = false;
      was.current = { turned, barW };
      const how =
        still || !placed.current
          ? STILL
          : swung
            ? { ...TURN, delay: 0.03 }
            : { ...SLIDE, velocity };
      animate(x, to.x, how);
      animate(y, to.y, how);
      animate(w, to.w, how);
      placed.current = true;
    },
    [spot, still, x, y, w, turned, barW]
  );
  useLayoutEffect(() => {
    send(at);
  }, [at, send, items]);
  useEffect(() => {
    const again = () => {
      placed.current = false;
      send(at);
    };
    window.addEventListener("resize", again);
    return () => window.removeEventListener("resize", again);
  }, [at, send]);
  return { x, y, w, left, send };
}
