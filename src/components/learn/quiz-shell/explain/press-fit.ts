// Fits a curve on the walk's calculator the way a student does: it presses Add Regression on the table,
// opens the menu and picks the model from it (founder, 2026-12-23: linear, quadratic and exponential are
// in the menu, so nobody types a fit by hand). Only the calculator's own buttons are pressed.

/** Presses its way to the model named as the menu names it ("Quadratic Regression"); returns a stop. */
export function pressFit(
  frame: HTMLElement,
  model: string,
  { reduced, ring }: { reduced: boolean; ring: string }
): () => void {
  let timer = 0;
  // the calculator draws itself in a shadow root of its own
  const inside = () =>
    [...frame.querySelectorAll("*")].find((el) => el.shadowRoot)?.shadowRoot ?? frame;
  const rings: HTMLElement[] = [];
  const pace = reduced ? 0 : 1;
  const press = (el: HTMLElement) => {
    if (!reduced) {
      const at = el.getBoundingClientRect();
      const mark = document.createElement("span");
      mark.className = ring;
      mark.style.left = `${at.left + Math.min(at.width / 2, 60)}px`;
      mark.style.top = `${at.top + at.height / 2}px`;
      document.body.append(mark);
      rings.push(mark);
    }
    timer = window.setTimeout(() => {
      el.click();
      rings.splice(0).forEach((m) => m.remove());
      timer = window.setTimeout(next, 750 * pace);
    }, 480 * pace);
  };
  const steps: (() => HTMLElement | null | undefined)[] = [
    () => inside().querySelector<HTMLElement>('[aria-label="Add Regression"]'),
    () => inside().querySelector<HTMLElement>(".kc-tr-model button"),
    () => inside().querySelector<HTMLElement>(`[role="option"][aria-label="${CSS.escape(model)}"]`),
  ];
  let at = 0;
  let tries = 0;
  function next() {
    if (at === steps.length) {
      // the calculator's own list moves, never the page around it
      const found = inside().querySelector<HTMLElement>(".kc-regression-params");
      let list = found?.parentElement;
      while (list && !/auto|scroll/.test(getComputedStyle(list).overflowY))
        list = list.parentElement;
      if (found && list)
        list.scrollBy({
          top: found.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom + 24,
          behavior: reduced ? "auto" : "smooth",
        });
      return;
    }
    const el = steps[at]();
    if (el) {
      at++;
      tries = 0;
      press(el);
    } else if (tries++ < 40) timer = window.setTimeout(next, 80);
  }
  next();
  return () => {
    window.clearTimeout(timer);
    rings.splice(0).forEach((m) => m.remove());
  };
}
