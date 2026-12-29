// The page around the walk's calculator follows it: on a phone, and on a short laptop screen, the calculator
// stands below the reason why an answer was wrong, so a line and its result would be typed out of sight.
// The page glides down to it once a line begins, and stays where it is while the student scrolls by hand.

/** What the student's own hand has done to the page. */
export type Hand = {
  /** When it last moved something. */
  at: number;
  /** It scrolled back up, away from the calculator, and has not come back. */
  away: boolean;
};

/** A hand that has been still this long has finished; a flick that glides on is still the hand. */
const REST = 800;
const HANDS = ["wheel", "touchmove", "keydown"] as const;
/** The room left under the calculator. */
const CLEAR = 10;
const PHONE = "(max-width: 700px)";

/** What scrolls around the calculator: the panel's own pane, a phone's sheet or the window; null where
 *  nothing does, or where the page is not ours to move (a report on a computer holds many questions). */
export function pageAround(frame: HTMLElement): HTMLElement | null {
  const flows = !!frame.closest("[data-explanation-panel][data-flow]");
  if (flows && !window.matchMedia?.(PHONE).matches) return null;
  let page = frame.parentElement;
  while (
    page &&
    !(
      /auto|scroll/.test(getComputedStyle(page).overflowY) &&
      page.scrollHeight > page.clientHeight + 12
    )
  )
    page = page.parentElement;
  page ??= document.scrollingElement as HTMLElement | null;
  if (!page || !flows) return page;
  // among other questions, only the walk that is being looked at moves the page
  const box = (frame.parentElement ?? frame).getBoundingClientRect();
  const { top, bottom } = edges(page);
  return box.top < bottom && box.bottom > top ? page : null;
}

function edges(page: HTMLElement) {
  if (page === document.scrollingElement) return { top: 0, bottom: window.innerHeight };
  return page.getBoundingClientRect();
}

/** How far the calculator, and on a phone the button under it, reaches below the page's edge. */
function under(frame: HTMLElement, page: HTMLElement): number {
  const low = Math.max(
    frame.getBoundingClientRect().bottom,
    frame.parentElement?.getBoundingClientRect().bottom ?? 0
  );
  return low - edges(page).bottom;
}

/** The calculator is not whole in sight, so the page will have to move for it. */
export function outOfSight(frame: HTMLElement): boolean {
  const page = pageAround(frame);
  return !!page && under(frame, page) > 1;
}

/** Notes in `hand` what the student does to the page; returns a stop. */
export function watchHand(frame: HTMLElement, hand: Hand): () => void {
  // past its end a phone lets the page spring back: that is no way up
  const topOf = (page: HTMLElement) =>
    Math.min(page.scrollTop, page.scrollHeight - page.clientHeight);
  let seen = pageAround(frame);
  let last = seen ? topOf(seen) : 0;
  /** Where the page is now, and whether the hand has brought it there. */
  const note = (byHand: boolean) => {
    const page = pageAround(frame);
    if (!page) return;
    const top = topOf(page);
    if (byHand && page === seen) {
      // a small move that leaves the calculator whole in sight is no way up from it
      if (under(frame, page) <= 1) hand.away = false;
      else if (top < last - 1) hand.away = true;
    }
    [seen, last] = [page, top];
  };
  // a browser may have moved the page before it tells of the hand
  const touched = () => {
    hand.at = performance.now();
    note(true);
  };
  // the page's own scroll bar
  const pressed = (e: Event) => {
    if (e.target === pageAround(frame)) touched();
  };
  const scrolled = (e: Event) => {
    if (e.target !== document && e.target !== pageAround(frame)) return;
    const byHand = performance.now() - hand.at <= REST;
    if (byHand) hand.at = performance.now();
    note(byHand);
  };
  const how = { passive: true, capture: true };
  for (const type of HANDS) document.addEventListener(type, touched, how);
  document.addEventListener("pointerdown", pressed, how);
  document.addEventListener("scroll", scrolled, how);
  return () => {
    for (const type of HANDS) document.removeEventListener(type, touched, how);
    document.removeEventListener("pointerdown", pressed, how);
    document.removeEventListener("scroll", scrolled, how);
  };
}

/**
 * Brings the calculator into sight for the line that has begun, and again when a longer reason or a slow
 * computer has pushed it down since, or the phone has been turned. It never starts while a glide or the student's hand is moving the
 * page, and never brings back a student who has scrolled up. Returns a stop.
 */
export function followPage(frame: HTMLElement, hand: Hand, reduced: boolean): () => void {
  let stood: number | null = null;
  let looks = 0;
  let timer = 0;
  const upright = window.matchMedia?.("(orientation: portrait)");
  const look = () => {
    const page = pageAround(frame);
    if (page) {
      const still = stood === null || stood === page.scrollTop;
      const top = under(frame, page);
      if (still && top > 1 && !hand.away && performance.now() - hand.at > REST)
        page.scrollBy?.({ top: top + CLEAR, behavior: reduced ? "auto" : "smooth" });
      stood = page.scrollTop;
    }
    if (++looks < 24) timer = window.setTimeout(look, 250);
  };
  // the new reason takes its place first, and a phone that is turned lays the page out anew
  const begin = () => {
    window.clearTimeout(timer);
    [stood, looks] = [null, 0];
    timer = window.setTimeout(look, 240);
  };
  begin();
  upright?.addEventListener?.("change", begin);
  return () => {
    window.clearTimeout(timer);
    upright?.removeEventListener?.("change", begin);
  };
}
