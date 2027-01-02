"use client";
// Two panes side by side only while each has room for its words. The explanation takes two fifths of the screen
// and the calculator half of it: beside either, on a tablet held sideways or a laptop, the passage and the question
// were two thin strips of about 30 letters a line. There the question is one pane, as on a tablet held upright, and
// they part again when the room is back.
import { useCallback, useState } from "react";
import { flushSync } from "react-dom";
import type { QuizLayout } from "./use-quiz-layout";

/** The least room two panes share, in CSS px: 420 each, about 45 letters of a passage a line. */
export const TWO_PANES_ROOM = 840;
/** What the explanation leaves the question (quiz-shell.module.css, .area[data-aside] .frame). */
const BESIDE_EXPLANATION = 0.6;

/** From this width a picture and a few words keep a pane each beside the explanation: they are short, and read calmer
 *  there than one under the other. */
const PICTURE_BESIDE_EXPLANATION = 1200;

export function panesFor(
  layout: QuizLayout,
  width: number | null,
  explained: boolean,
  /** What stands beside the question is a picture, not a passage to read. */
  picture = false
): QuizLayout {
  if (layout !== "wide" || width === null) return layout;
  if (explained && picture && width >= PICTURE_BESIDE_EXPLANATION) return "wide";
  const room = explained ? width * BESIDE_EXPLANATION : width;
  return room >= TWO_PANES_ROOM ? "wide" : "medium";
}

/** The layout the question's panes are drawn in, and the ref of the box they share. */
export function usePanes(layout: QuizLayout, explained: boolean, picture: boolean) {
  const [width, setWidth] = useState<number | null>(null);
  const ref = useCallback((box: HTMLElement | null) => {
    // older browsers and test pages have no ResizeObserver: there the layout alone decides
    if (!box || typeof ResizeObserver === "undefined") return;
    setWidth(box.clientWidth || null);
    // at once, before the new size is painted: never a frame of two squeezed panes
    const ro = new ResizeObserver(() => flushSync(() => setWidth(box.clientWidth || null)));
    ro.observe(box);
    return () => ro.disconnect();
  }, []);
  return { ref, panes: panesFor(layout, width, explained, picture) };
}
