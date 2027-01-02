import type { CSSProperties, MouseEvent, ReactNode, Ref } from "react";
import { NEEDS_CODE } from "@/lib/perf/early-forms";

/** A second tap this soon, and this near, belongs to the first one. */
const DOUBLE_TAP_MS = 600;
const NEAR = 24;
let tapped = { at: 0, x: 0, y: 0, on: null as EventTarget | null };
/** An answer goes on by itself, so the second tap of a double one fell on whatever lay under the finger by then, and
 *  answered the next question unseen. Kept here, as each question is a new card. */
function oneTap(e: MouseEvent) {
  const was = tapped;
  // a key has no place on the screen
  if (!e.detail) return;
  tapped = { at: e.timeStamp, x: e.clientX, y: e.clientY, on: e.target };
  const near = Math.abs(e.clientX - was.x) < NEAR && Math.abs(e.clientY - was.y) < NEAR;
  if (!near || e.timeStamp - was.at > DOUBLE_TAP_MS || !was.on) return;
  if ((was.on as Node).isConnected) return;
  e.preventDefault();
  e.stopPropagation();
}

/** What holds a question: a form, so Enter goes on. The last screen is none: the free call opens over it with a form
 *  of its own, and a browser swallows what a form inside a form sends ("Schedule my call" did nothing, 2027-01-01). */
export function QuestionCard({
  last,
  onSend,
  ref,
  style,
  children,
}: {
  last: boolean;
  onSend: () => void;
  ref: Ref<HTMLElement>;
  style: CSSProperties;
  children: ReactNode;
}) {
  const same = { className: "rs-start", style, children, onClickCapture: oneTap };
  return last ? (
    <div {...same} ref={ref as Ref<HTMLDivElement>} />
  ) : (
    <form
      {...same}
      {...NEEDS_CODE}
      ref={ref as Ref<HTMLFormElement>}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSend();
      }}
    />
  );
}
