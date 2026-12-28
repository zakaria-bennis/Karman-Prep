/** Waits until the browser has painted what is on screen now and answered any tap that is waiting: long work done in
 *  pieces, with one of these between them, never holds the page. */
export const breathe = () =>
  new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done, 0)));
