// A pressed button link (the site's gold buttons) stays pressed while its next page is on the way, and
// lets go once that page cannot be coming any more: the page shows again (back from the browser's
// cache), the tab comes back into view, or after PRESS_CEILING_MS (Stop pressed while the next page was
// slow, or a link that answered with a download). Never left shrunk and dead until a reload.
import { busy } from "./kit";

export const PRESS_CEILING_MS = 10_000;

/** Listens until `signal` aborts; returns the press to call on a button link. */
export function watchPresses(root: ParentNode, signal: AbortSignal): (button: HTMLElement) => void {
  let ceiling: ReturnType<typeof setTimeout> | undefined;
  const release = () => {
    clearTimeout(ceiling);
    root.querySelectorAll<HTMLElement>('a.btn[aria-busy="true"]').forEach((a) => busy(a, false));
  };
  addEventListener("pageshow", release, { signal });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.visibilityState === "visible") release();
    },
    { signal }
  );
  signal.addEventListener("abort", () => clearTimeout(ceiling));
  return (button) => {
    busy(button, true);
    clearTimeout(ceiling);
    ceiling = setTimeout(release, PRESS_CEILING_MS);
  };
}
