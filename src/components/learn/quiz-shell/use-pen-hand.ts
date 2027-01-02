"use client";

import { type RefObject, useEffect } from "react";
import { PALM_MIN_CONTACT_PX, TAP_MAX_MOVE_PX, type RoutingState } from "@/lib/quiz/ink/routing";

/** A hand lifts a moment after the pen does, and comes down a moment before it. */
const HAND_MS = 400;
/** The click of a touch follows its lift at once. */
const CLICK_MS = 400;

/**
 * Touches of a hand at work that are not presses, anywhere on the quiz screen:
 * - the hand resting on the screen while the pen writes. It chose the answer under it, or crossed one out;
 * - with the highlighter on, a drag over the words of an answer. It chose that answer.
 * Their click is stopped. A finger's press with the pen away, a tap of the pen, the keyboard and a screen
 * reader press as always.
 */
export function usePenHand(routing: RefObject<RoutingState>) {
  useEffect(() => {
    const down = new Map<number, { x: number; y: number; hand: boolean; dragged: boolean }>();
    const pens = new Set<number>();
    let penAt = -Infinity;
    let stopUntil = -Infinity;
    const isPen = (e: PointerEvent) => e.pointerType === "pen";

    const onDown = (e: PointerEvent) => {
      // a new press of its own: what the last one left does not reach it
      if (!pens.size && e.isPrimary) stopUntil = -Infinity;
      if (isPen(e)) {
        pens.add(e.pointerId);
        for (const touch of down.values()) touch.hand = true;
      }
      const palm = Math.max(e.width, e.height) > PALM_MIN_CONTACT_PX && !!routing.current?.penSeen;
      const resting = pens.size > 0 || e.timeStamp - penAt < HAND_MS || palm;
      down.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        hand: e.pointerType === "touch" && resting,
        dragged: false,
      });
    };
    const onMove = (e: PointerEvent) => {
      const at = down.get(e.pointerId);
      if (at && Math.hypot(e.clientX - at.x, e.clientY - at.y) >= TAP_MAX_MOVE_PX)
        at.dragged = true;
    };
    const onEnd = (e: PointerEvent) => {
      const at = down.get(e.pointerId);
      down.delete(e.pointerId);
      if (isPen(e)) {
        pens.delete(e.pointerId);
        penAt = e.timeStamp;
      }
      if (!at) return;
      if (at.hand || (at.dragged && routing.current?.highlighting))
        stopUntil = e.timeStamp + CLICK_MS;
    };
    const onClick = (e: MouseEvent) => {
      // made by code (the pen's tap, InkLayer.tsx), by the keyboard or by a screen reader
      if (!e.isTrusted || !e.detail || e.timeStamp > stopUntil) return;
      if (!(e.target as Element | null)?.closest?.("[data-quiz-shell]")) return;
      // the highlight's own pane, and the tools, are pressed
      if (routing.current?.highlighting && !(e.target as Element).closest("[data-ink-choice]"))
        return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onEnd, true);
    window.addEventListener("pointercancel", onEnd, true);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", onEnd, true);
      window.removeEventListener("pointercancel", onEnd, true);
      window.removeEventListener("click", onClick, true);
    };
  }, [routing]);
}
