// The arrow keys inside a row of tabs or radio buttons drawn as plain buttons: they move to the next or the
// previous one, round the end, and pick it, and the whole row is one Tab stop (the picked one has
// tabIndex 0, the others -1), the way a browser's own radio buttons work.
import type { KeyboardEvent } from "react";

export function pickWithArrows(e: KeyboardEvent<HTMLElement>) {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const all = [
    ...e.currentTarget.querySelectorAll<HTMLButtonElement>(
      ':is([role="radio"], [role="tab"]):not(:disabled)'
    ),
  ];
  const at = all.indexOf(e.target as HTMLButtonElement);
  if (at < 0) return;
  const to = {
    ArrowRight: at + 1,
    ArrowDown: at + 1,
    ArrowLeft: at - 1,
    ArrowUp: at - 1,
    Home: 0,
    End: all.length - 1,
  }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  const next = all[(to + all.length) % all.length];
  next.focus();
  next.click();
}
