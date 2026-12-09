"use client";

// When a Transfer control shows (founder, 2026-12-07). On an answer choice the control is only for
// the choice in hand: the one the pointer is over, or on touch (no hover) the picked one, never all
// four at once. In a table frame it shows while the pointer is over the table. The attributes it
// writes are read by transfer-control.css.

import { useEffect, type RefObject } from "react";
import { isHoverPointer } from "./transfer-selection";

export function useChoiceReveal(
  anchor: RefObject<HTMLElement | null>,
  placement: string,
  /** Also mark the choice or table as hovered (TransferControl does its own, for Escape). */
  hover: boolean
): void {
  useEffect(() => {
    const a = anchor.current;
    if (a === null) return;
    const host =
      placement === "cluster"
        ? a.closest("[data-calculator-cluster]")?.parentElement
        : placement === "corner"
          ? a.parentElement
          : null;
    if (!(host instanceof HTMLElement)) return;
    const stops: (() => void)[] = [];
    if (placement === "cluster") {
      const sync = () => {
        a.dataset.picked = String(host.querySelector('[aria-checked="true"]') !== null);
      };
      sync();
      const observer = new MutationObserver(sync);
      observer.observe(host, {
        subtree: true,
        attributes: true,
        attributeFilter: ["aria-checked"],
      });
      stops.push(() => observer.disconnect());
    }
    if (hover) {
      const enter = (e: PointerEvent) => {
        if (isHoverPointer(e)) a.dataset.hover = "true";
      };
      const leave = () => delete a.dataset.hover;
      host.addEventListener("pointerenter", enter);
      host.addEventListener("pointerleave", leave);
      stops.push(() => {
        host.removeEventListener("pointerenter", enter);
        host.removeEventListener("pointerleave", leave);
      });
    }
    return () => {
      for (const stop of stops) stop();
      delete a.dataset.picked;
      delete a.dataset.hover;
    };
  }, [anchor, placement, hover]);
}
