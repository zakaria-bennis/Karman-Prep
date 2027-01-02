// Waits for what the page does, not for a time: a window that has closed, a button that has woken, the keyboard that
// has moved. It looks again at each change of the page. testing-library's own waitFor gives up after one second, which
// a busy machine needs for a window's closing alone. Here the test's own limit is the only clock.
import { getConfig, screen } from "@testing-library/react";

/** The very moment it is so. For a page drawn without testing-library. */
export const seen = (yes: () => boolean): Promise<void> =>
  new Promise((done) => {
    const look = () => {
      if (!yes()) return;
      page.disconnect();
      document.removeEventListener("focusin", look);
      done();
    };
    const page = new MutationObserver(look);
    page.observe(document, { subtree: true, childList: true, attributes: true });
    document.addEventListener("focusin", look);
    look();
  });

export const until = (yes: () => boolean): Promise<unknown> =>
  getConfig().asyncWrapper(() => seen(yes));

/** The window on top has closed: its leaving has ended, and it is off the page. */
export function sheetGone() {
  const sheet = screen.getByRole("dialog");
  return until(() => !sheet.isConnected);
}

/** A button in a window that has only just opened takes a press now (useReady). */
export function awake(name: string) {
  const button = screen.getByRole("button", { name });
  return until(() => button.ariaDisabled !== "true");
}

/** What was sent has ended whole: no button is busy any more. Its answer shows a moment earlier, and a press in between
 *  leaves work lying in React's queue for tests (`act`), which only tests have: a window then never closes. */
export const settled = () => until(() => !document.querySelector('[aria-busy="true"]'));
