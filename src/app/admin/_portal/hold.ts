/** The second half of a double press is never an answer: it lands on a question, or an Undo, that took the
 *  button's place under the finger and was not read yet. */
export const DOUBLE_MS = 600;

/** Said when a window opens over the page: a small message still on the screen goes, so it covers none of it. */
export const WINDOW_OPENS = "karman-admin-window";

/**
 * While a sheet is open, the keyboard and a screen reader stay in it. It stands inside the portal's root,
 * beside the page it covers, so what is beside it there goes out of reach; the scrim stays, a press on it
 * closes the sheet, and so does a live region, which says how a press went. Returns the undo, which hands the
 * focus back to the button that opened it.
 */
export function holdSheet(sheet: HTMLElement): () => void {
  window.dispatchEvent(new Event(WINDOW_OPENS));
  const from = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const behind = [...(sheet.parentElement?.children ?? [])].filter(
    (el) => el !== sheet && !el.matches("[data-scrim], [role=status], [inert]")
  );
  for (const el of behind) el.setAttribute("inert", "");
  if (!sheet.contains(from)) sheet.focus({ preventScroll: true });
  return () => {
    for (const el of behind) el.removeAttribute("inert");
    if (from?.isConnected && !sheet.contains(from)) from.focus({ preventScroll: true });
  };
}

/**
 * For a screen that covers the whole portal (a question as the quiz shows it): everything beside what holds it
 * goes out of reach, all the way up to the portal's root, so no Tab lands on a button nobody can see.
 */
export function holdPage(inside: HTMLElement): () => void {
  const behind: Element[] = [];
  for (let el = inside; !el.matches("[data-admin-root], body"); el = el.parentElement!) {
    if (!el.parentElement) break;
    for (const other of el.parentElement.children)
      if (other !== el && !other.matches("[role=status], [inert]")) behind.push(other);
  }
  for (const el of behind) el.setAttribute("inert", "");
  return () => {
    for (const el of behind) el.removeAttribute("inert");
  };
}
