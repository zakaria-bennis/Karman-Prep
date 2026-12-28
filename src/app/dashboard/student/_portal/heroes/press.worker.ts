// Prints the Library's book away from the page itself, so a tap is answered meanwhile. Each picture goes back upside
// down: that is how the graphics card reads one.
import { drawCover } from "./coverArt";
import { drawPage, PAGE } from "./pageArt";
import type { Job, Printed } from "./press";

// Drawn in plain memory (willReadFrequently), never on the graphics card: a picture kept there by this thread is lost
// when the thread ends, and Chrome then showed the page it was on black (2026-12-27).
const paper = (w: number, h: number) => {
  const c = new OffscreenCanvas(w, h);
  return { c, g: c.getContext("2d", { willReadFrequently: true })! };
};

function turned(c: OffscreenCanvas): ImageBitmap {
  const over = paper(c.width, c.height);
  over.g.setTransform(1, 0, 0, -1, 0, c.height);
  over.g.drawImage(c, 0, 0);
  return over.c.transferToImageBitmap();
}

function print(job: Job): OffscreenCanvas[] {
  if (typeof job === "string") return drawCover(job, paper).map((one) => one.c);
  const page = paper(PAGE.wide, PAGE.tall);
  drawPage(page.g, job);
  return [page.c];
}

addEventListener("message", (e: MessageEvent<readonly Job[]>) => {
  for (const job of e.data) {
    const pictures = print(job).map(turned);
    postMessage({ job, pictures } satisfies Printed, { transfer: pictures });
  }
  // the last word: nothing more to print
  postMessage(null);
});
