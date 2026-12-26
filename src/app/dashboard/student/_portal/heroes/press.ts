// The print on the Library's book: its pages and the leather of its binding, asked for as soon as the Library opens and
// drawn on a second thread (press.worker.ts). A browser without one there draws each here when it is needed. (Drawn here
// for everyone, the pages held the scene back by 1.5 s on a slow phone, and the leather held every tap for up to 0.8 s
// just after; 2026-12-26.) Kept apart from book.ts, so the printing starts before three.js has arrived.
import { drawCover, FACES, type Face } from "./coverArt";
import { drawPage, LEAVES, PAGE } from "./pageArt";

/** A page by its number, or a face of the binding. */
export type Job = number | Face;
export interface Printed {
  job: Job;
  pictures: ImageBitmap[];
}
export type Pictures = readonly (ImageBitmap | HTMLCanvasElement)[];

/** Two pages lie open under the leaves, and every leaf has two faces. */
export const PAGES = 2 + 2 * LEAVES;
/** Seen first: page 0, and the front of the first leaf. */
export const SEEN = [0, 3];
export const LATER = Array.from({ length: PAGES }, (_, n) => n).filter((n) => !SEEN.includes(n));
const ORDER: readonly Job[] = [...SEEN, ...LATER, ...FACES];

const paper = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d")! };
};

function printHere(job: Job): Pictures {
  if (typeof job === "string") return drawCover(job, paper).map((one) => one.c);
  const page = paper(PAGE.wide, PAGE.tall);
  drawPage(page.g, job);
  return [page.c];
}

export interface Press {
  /** What was asked for, once it is printed; null if the scene has gone meanwhile. */
  get(job: Job): Promise<Pictures | null>;
  /** The same, now: drawn here if it has not come yet. */
  now(job: Job): Pictures;
  /** The scene is gone: nothing more is printed, and the pictures' memory is given back. */
  stop(): void;
}

/** Starts the printing. With nothing to print it only fetches the second thread's code, for the next time. */
export function startPress(jobs: readonly Job[] = ORDER): Press {
  const done = new Map<Job, Pictures>();
  const waiting = new Map<Job, () => void>();
  let press: Worker | null = null;
  let over = false;
  const rest = () => {
    press?.terminate();
    press = null;
    waiting.forEach((go) => go());
    waiting.clear();
  };
  const now = (job: Job) => {
    const pictures = done.get(job) ?? printHere(job);
    done.set(job, pictures);
    return pictures;
  };
  if (typeof OffscreenCanvas !== "undefined" && typeof Worker !== "undefined")
    try {
      press = new Worker(new URL("./press.worker.ts", import.meta.url), { type: "module" });
      press.onmessage = (e: MessageEvent<Printed | null>) => {
        if (!e.data) return rest();
        const { job, pictures } = e.data;
        if (done.has(job)) return pictures.forEach((p) => p.close());
        done.set(job, pictures);
        waiting.get(job)?.();
        waiting.delete(job);
      };
      // whoever still waits has it drawn here
      press.onerror = rest;
      press.postMessage(jobs);
    } catch {
      rest();
    }
  return {
    now,
    async get(job) {
      if (press && !done.has(job)) await new Promise<void>((go) => waiting.set(job, go));
      return over ? null : now(job);
    },
    stop() {
      over = true;
      rest();
      for (const pictures of done.values())
        for (const picture of pictures) if ("close" in picture) picture.close();
      done.clear();
    },
  };
}
