// A meeting is opened in a tab of its own. Two presses this close together are a double tap, and opened Zoom twice;
// a call that drops a moment later is joined again.
import type { MouseEvent } from "react";

const TWICE_MS = 1500;
let last = { link: "", at: 0 };

/** Whether this press on this meeting is the second of a double tap. */
function second(link: string): boolean {
  if (link === last.link && Date.now() - last.at < TWICE_MS) return true;
  last = { link, at: Date.now() };
  return false;
}

export function openMeeting(link: string) {
  if (!second(link)) window.open(link, "_blank", "noopener,noreferrer");
}

/** For a Join that is a link: the browser opens it, once. */
export const joinOnce = (e: MouseEvent<HTMLAnchorElement>) => {
  if (second(e.currentTarget.href)) e.preventDefault();
};
