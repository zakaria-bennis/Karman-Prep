// Dragging the Library's split sky (LibraryHero.tsx): the seam follows one finger, and letting go
// far enough over chooses that half. A second finger, or a pinch the browser takes over, puts the
// seam back and chooses nothing (onePress.ts).
import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { letGoUnseen, ownFinger, pressDown, pressEnd, type Press } from "./onePress";
import type { Side } from "./heroes/stage";

/** The sky as the drag sees it, or null while it cannot be dragged (not built yet, or leaving). */
export interface Seam {
  /** The finger is at this point, or (null) has let go; `back` lets go without choosing. Returns the
   *  half chosen, if any. */
  drag(at: { x: number; y: number } | null, back?: boolean): Side | null;
  toWorld(x: number, y: number): { x: number; y: number };
}

export function useSeamDrag(seam: () => Seam | null, choose: (side: Side) => void) {
  const press = useRef<Press | null>(null);
  /* the press that just ended dragged or had a second finger: the click that may follow is not a press */
  const spent = useRef(false);
  const end = (e: ReactPointerEvent, cancelled: boolean) => {
    const p = press.current;
    const { over, act } = pressEnd(p, e, cancelled);
    if (!over || !p) return;
    press.current = null;
    spent.current = p.moved || p.spoiled;
    const now = seam();
    if (!now || !act) return;
    const side = now.drag(null, act === "back");
    if (act === "drop" && side !== null) choose(side);
  };
  const handlers = {
    onPointerDown: (e: ReactPointerEvent) => {
      const was = press.current;
      const next = pressDown(was, e);
      if (next !== was || !was) {
        spent.current = false;
        // a press that was never let go (see pressDown) and had dragged the seam: put it back
        if (was?.moved) seam()?.drag(null, true);
      }
      press.current = next;
    },
    onPointerMove: (e: ReactPointerEvent) => {
      const p = press.current;
      if (!ownFinger(p, e)) return;
      // the mouse came back with no button held: the release was lost, the seam goes back
      if (letGoUnseen(e)) return end(e, true);
      const now = seam();
      if (!now) return;
      if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 10) return;
      p.moved = true;
      now.drag(now.toWorld(e.clientX, e.clientY));
    },
    onPointerUp: (e: ReactPointerEvent) => end(e, false),
    onPointerCancel: (e: ReactPointerEvent) => end(e, true),
  };
  /** True when a click now would come from a drag or a two-finger touch, not a press. */
  const spentPress = () => spent.current;
  return { handlers, spentPress };
}
