/*
 * A press on a link to the museum answers in the very next frame (founder, 2026-12-28: "there is a split second where
 * nothing happens ... it seem[s] like the button didn't work"). The floor gives way at once: the page starts up, quickly
 * and then ever slower, with the edge of the boards showing under it, however long the hall below still needs. The fall
 * takes over from exactly there (ride.ts). The browser's own compositor moves it, so nothing the page is busy with holds
 * it up.
 */

/** How far the page gives, in parts of the screen: at once, and by the end of the longest wait. */
const GIVES = [0.022, 0.06];
const WAITS_MS = 3000;

export class Lift {
  /** Everything of the page: it goes up as one. */
  readonly page: HTMLElement[];
  private moves: Animation[];
  /** The boards' own edge, right under the page. */
  private edge = document.createElement("div");
  private tall: number;

  constructor(ks: HTMLElement) {
    this.page = [...ks.children].filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement && !el.matches(".way, script, style, noscript, link")
    );
    this.edge.className = "way way-edge";
    this.edge.setAttribute("aria-hidden", "true");
    ks.append(this.edge);
    this.tall = this.edge.offsetTop;
    /* what comes into view below as the page goes up stays out of the picture: it ends at the screen's edge */
    const more = this.page.map((el) => el.getBoundingClientRect().bottom - this.tall);
    this.page.forEach((el, i) => {
      if (more[i] > 0) el.style.clipPath = `inset(-200vh -100vw ${more[i].toFixed(1)}px)`;
    });
    const [soon, late] = GIVES.map((g) => `0 ${(-g * this.tall).toFixed(1)}px`);
    const to = [
      { translate: "0 0", easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" },
      { translate: soon, offset: 0.06, easing: "cubic-bezier(0.1, 0.4, 0.5, 1)" },
      { translate: late },
    ];
    this.moves = [...this.page, this.edge].map((el) =>
      el.animate(to, { duration: WAITS_MS, fill: "forwards" })
    );
  }

  /** How far up it is by now, as a part of the screen. From here on the page is moved by its style. */
  hand(): number {
    const up = -parseFloat(getComputedStyle(this.edge).translate.split(" ")[1]) || 0;
    for (const el of [...this.page, this.edge]) el.style.translate = `0 ${(-up).toFixed(1)}px`;
    this.moves.forEach((m) => m.cancel());
    return up / this.tall;
  }

  /** The hall is drawn under the page now. */
  bare() {
    this.edge.remove();
  }

  dispose() {
    this.bare();
    this.moves.forEach((m) => m.cancel());
    for (const el of this.page) {
      el.style.removeProperty("translate");
      el.style.removeProperty("clip-path");
    }
  }
}
