/*
 * While a quiz has the screen, the portal behind it is out of reach: the keyboard and a screen reader
 * stay in the quiz (walk, 2026-12-01: focus stayed on the portal's menu, some twenty Tab presses from the
 * first answer). Everything already on the page beside the quiz is made inert; what opens later (a
 * calculator window, a menu) is untouched. A start card already up in it has put the focus on its Start,
 * and keeps it. Returns the undo, which also hands focus back to where it was.
 */
export function holdFocus(layer: HTMLElement | null, doc: Document = document): () => void {
  if (!layer) return () => {};
  const now = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
  const inside = !!now && layer.contains(now);
  const behind = [...doc.body.children].filter(
    (el) => el !== layer && !el.contains(layer) && !el.hasAttribute("inert")
  );
  for (const el of behind) el.setAttribute("inert", "");
  if (!inside) layer.focus({ preventScroll: true });
  return () => {
    for (const el of behind) el.removeAttribute("inert");
    if (!inside && now?.isConnected) now.focus({ preventScroll: true });
  };
}
