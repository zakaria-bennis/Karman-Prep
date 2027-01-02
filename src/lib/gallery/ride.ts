/*
 * The museum's entrance under another page of the site, and the fall into it (way.ts). The hall is drawn on a canvas over
 * the page that shows only below the page's lower end; the page is moved up by exactly as much as that end has risen, so
 * the two are one thing to the eye: a floor, the thick edge of a ceiling, and the hall under it.
 */
import type { Lift } from "./lift";
import { Walk } from "./walk";

export class Ride {
  private box = document.createElement("div");
  private canvas = this.box.appendChild(document.createElement("canvas"));
  private walk: Walk;
  private above: Lift | null = null;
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
      goal: () => this.stop,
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
      await it.ahead();
      return it;
    }
    it.dispose();
    return null;
  }

  private lift = (edge: number) => {
    this.box.style.clipPath = `inset(${(edge * 100).toFixed(3)}% 0 0 0)`;
    const up = ((edge - 1) * this.box.clientHeight).toFixed(1);
    if (!this.above) return;
    for (const el of this.above.page) el.style.translate = `0 ${up}px`;
    this.above.bare();
  };

  private get of(): string {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    return [this.ks.dataset.mode, w, h, this.stop].join();
  }

  /** The same picture while nobody waits for it. */
  private async ahead() {
    const { of } = this;
    const url = await this.walk.photograph();
    if (url) this.seen = { of, url };
  }

  /** Takes the picture ahead of the fall, so that nothing has to wait for it at the end. */
  private look(): string {
    const { of } = this;
    if (this.seen.of !== of) this.seen = { of, url: this.walk.picture() };
    return this.seen.url;
  }

  /** Drops the visitor in at a stop of the walk, from under a page that has begun to rise. Done as they come to stand, with
   *  a picture of what they see. */
  async fall(stop: number, above: Lift): Promise<string> {
    this.stop = stop;
    this.above = above;
    /* the picture for the page that carries on is taken while the compositor moves this one */
    this.look();
    await this.walk.land(above.hand());
    const hall = this.look();
    /* a drawing on the graphics card is gone the moment this page is left, and its place showed white before the museum was
       painted: the browser holds a plain picture of the same hall */
    const still = new Image();
    still.src = hall;
    await still.decode().catch(() => {});
    this.box.append(still);
    return hall;
  }

  dispose() {
    this.walk.dispose();
    this.above = null;
    /* Safari keeps a canvas's memory until its size is nothing */
    this.canvas.width = this.canvas.height = 0;
    this.box.remove();
  }
}
