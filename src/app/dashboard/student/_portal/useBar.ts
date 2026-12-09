// The phone bar's hooks: how wide it is, and the lens being dragged along it.
import type { MotionValue } from "framer-motion";
import {
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { letGoUnseen, ownFinger, pressDown, pressEnd, type Press } from "./onePress";

/** The bar's width, kept as it changes. Nothing is measured on the desktop rail. */
export function useBarWidth(list: RefObject<HTMLUListElement | null>, rail: boolean) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const ul = list.current;
    if (!ul || rail) return;
    const measure = () => setWidth(ul.clientWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(ul);
    return () => watch.disconnect();
  }, [list, rail]);
  return width;
}

/* where a flick comes to rest (Apple's deceleration rate, Designing Fluid Interfaces) */
const project = (v: number) => ((v / 1000) * 0.99) / (1 - 0.99);

/** The lens follows a finger dragged along the bar, pulling back softly past either end. Let go, it
 *  is thrown: `onThrow` is told where its speed was carrying it, and that speed. One finger only
 *  (onePress.ts): a second finger, or a pinch the browser takes over, ends the drag with `onBack`
 *  (the lens goes home) and never throws it. */
export function useLensDrag(
  x: MotionValue<number>,
  on: boolean,
  onThrow: (to: number, velocity: number) => void,
  onBack: () => void
) {
  const drag = useRef<(Press & { from: number; lastX: number; lastT: number; v: number }) | null>(
    null
  );
  const down = (e: ReactPointerEvent<HTMLUListElement>) => {
    if (!on) return;
    const was = drag.current;
    const p = pressDown(was, e);
    if (!p || p === was) return;
    // a press that was never let go (see pressDown) and had carried the lens: the lens goes home
    if (was?.moved) onBack();
    drag.current = { ...p, from: x.get(), lastX: e.clientX, lastT: e.timeStamp, v: 0 };
  };
  const move = (e: ReactPointerEvent<HTMLUListElement>) => {
    const d = drag.current;
    if (!ownFinger(d, e)) return;
    // the mouse came back with no button held: the release was lost, the lens goes home
    if (letGoUnseen(e)) return end(e, true);
    if (!d.moved && Math.abs(e.clientX - d.x) < 10) return;
    if (!d.moved) {
      d.moved = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.v = 0.6 * d.v + 0.4 * (((e.clientX - d.lastX) / dt) * 1000);
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    const w = e.currentTarget.offsetWidth;
    const raw = d.from + (e.clientX - d.x);
    const over = raw < 28 ? raw - 28 : raw > w - 28 ? raw - (w - 28) : 0;
    x.set(raw - over + over * 0.25);
  };
  const end = (e: ReactPointerEvent<HTMLUListElement>, cancelled: boolean) => {
    const d = drag.current;
    const { over, act } = pressEnd(d, e, cancelled);
    if (!over || !d) return;
    drag.current = null;
    if (act === "drop") onThrow(x.get() + project(d.v), d.v);
    else if (act === "back") onBack();
  };
  return {
    down,
    move,
    up: (e: ReactPointerEvent<HTMLUListElement>) => end(e, false),
    cancel: (e: ReactPointerEvent<HTMLUListElement>) => end(e, true),
  };
}

/** The bar's lens drag wired to the bar (Shell.tsx): thrown onto an item, that page opens; thrown
 *  onto More, the bar turns as a press would; a pinch, not a drag, sends the lens back to the lit
 *  item. */
export function useBarLens<T extends string>(
  x: MotionValue<number>,
  on: boolean,
  bar: {
    items: readonly T[];
    at: number;
    nearest: (px: number) => number;
    send: (i: number, velocity?: number) => void;
    turn: () => void;
    go: (item: T) => void;
  }
) {
  const { items, at, nearest, send, turn, go } = bar;
  return useLensDrag(
    x,
    on,
    (to, v) => {
      const i = nearest(to);
      if (items[i] === "more") {
        send(at, v);
        turn();
      } else {
        go(items[i]);
        send(i, v);
      }
    },
    () => send(at)
  );
}
