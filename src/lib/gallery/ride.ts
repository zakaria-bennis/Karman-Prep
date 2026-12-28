/*
 * The museum's entrance under another page of the site, and the fall into it (way.ts). The hall is drawn on a canvas over
 * the page that shows only below the page's lower end; the page is moved up by exactly as much as that end has risen, so
 * the two are one thing to the eye: a floor, the thick edge of a ceiling, and the hall under it.
 */
import { HOME } from "./plan";
import { Walk } from "./walk";

export class Ride {
  private box = document.createElement("div");
  private canvas = this.box.appendChild(document.createElement("canvas"));
  private walk: Walk;
  private page: HTMLElement[] = [];
  private stop = 0;
  /** What the visitor will see when they stand, and the screen and hour it was taken for. */
  private seen = { of: "", url: "" };

  private constructor(
    private ks: HTMLElement,
    onReady: () => void
  ) {
    this.box.className = "way way-below";
    this.box.setAttribute("aria-hidden", "true");
    ks.append(this.box);
    this.walk = new Walk(this.canvas, {
      below: true,
      whole: true,
      scrolled: () => HOME + this.stop,
      room: () => [0.12, 0.44],
      night: () => ks.dataset.mode === "dark",
      onReady,
      onWalk: () => {},
      onLid: this.lift,
    });
  }

  /** The hall stands ready; null where this device cannot draw it. */
  static async ready(ks: HTMLElement): Promise<Ride | null> {
    let up = () => {};
    const drawn = new Promise<void>((done) => (up = done));
    const it = new Ride(ks, () => up());
    if (await it.walk.start()) {
      await drawn;
      it.look();
      return it;
    }
    it.dispose();
    return null;
  }

  private lift = (edge: number) => {
    this.box.style.clipPath = `inset(${(edge * 100).toFixed(3)}% 0 0 0)`;
    const up = ((edge - 1) * this.box.clientHeight).toFixed(1);
    for (const el of this.page) el.style.translate = `0 ${up}px`;
  };

  /** Takes the picture ahead of the fall, so that nothing has to wait for it at the end. */
  private look(): string {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const of = [this.ks.dataset.mode, w, h, this.stop].join();
    if (this.seen.of !== of) this.seen = { of, url: this.walk.picture() };
    return this.seen.url;
  }

  /** Drops the visitor in at a stop of the walk. Done as they come to stand, with a picture of what they see. */
  async fall(stop: number): Promise<string> {
    this.stop = stop;
    this.page = [...this.ks.children].filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement && !el.matches(".way, script, style, noscript, link")
    );
    /* what comes into view below as the page goes up stays out of the picture: it ends at the screen's edge */
    const { bottom } = this.box.getBoundingClientRect();
    for (const el of this.page) {
      const more = el.getBoundingClientRect().bottom - bottom;
      if (more > 0) el.style.clipPath = `inset(-200vh -100vw ${more.toFixed(1)}px)`;
    }
    /* one frame for the graphics card to take the page up as a whole */
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await this.walk.land();
    return this.look();
  }

  dispose() {
    this.walk.dispose();
    for (const el of this.page) {
      el.style.removeProperty("translate");
      el.style.removeProperty("clip-path");
    }
    /* Safari keeps a canvas's memory until its size is nothing */
    this.canvas.width = this.canvas.height = 0;
    this.box.remove();
  }
}
