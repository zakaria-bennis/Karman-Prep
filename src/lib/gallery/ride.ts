/*
 * The museum's entrance under another page of the site, and the fall into it (way.ts). The way down is drawn on a canvas
 * over the page and shows through a hole that opens in the page where the visitor pressed, while the page rushes past.
 */
import { hole, type Point } from "./hole";
import { HOME } from "./plan";
import { Walk } from "./walk";

export class Ride {
  private box = document.createElement("div");
  private canvas = this.box.appendChild(document.createElement("canvas"));
  private walk: Walk;
  private page: HTMLElement[] = [];
  private at: Point = { x: 0, y: 0 };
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
      onPage: this.pass,
    });
  }

  /** Everything stands ready; null where this device cannot draw it. */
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

  private pass = (page: number) => {
    const { style } = this.box;
    style.clipPath = page < 1 ? "none" : "";
    if (page >= 1) return;
    const { scale, through } = hole(page, this.at, this.box.clientWidth, this.box.clientHeight);
    style.maskImage = page > 0 ? through : "none";
    for (const el of this.page) el.style.scale = page > 0 ? scale.toFixed(4) : "";
  };

  /** Takes the picture ahead of the fall, so that nothing has to wait for it at the end. */
  private look(): string {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const of = [this.ks.dataset.mode, w, h, this.stop].join();
    if (this.seen.of !== of) this.seen = { of, url: this.walk.picture() };
    return this.seen.url;
  }

  /** Drops the visitor in at a stop of the walk, through the page at the place they pressed. Done as they come to stand,
   *  with a picture of what they see. */
  async fall(stop: number, at: Point): Promise<string> {
    this.stop = stop;
    this.at = at;
    this.page = [...this.ks.children].filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement && !el.matches(".way, script, style, noscript, link")
    );
    for (const el of this.page) {
      const { left, top } = el.getBoundingClientRect();
      el.style.transformOrigin = `${(at.x - left).toFixed(1)}px ${(at.y - top).toFixed(1)}px`;
    }
    /* one frame for the graphics card to take the page up as a whole */
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await this.walk.land();
    return this.look();
  }

  dispose() {
    this.walk.dispose();
    for (const el of this.page) {
      el.style.removeProperty("scale");
      el.style.removeProperty("transform-origin");
    }
    /* Safari keeps a canvas's memory until its size is nothing */
    this.canvas.width = this.canvas.height = 0;
    this.box.remove();
  }
}
