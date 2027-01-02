/*
 * The pictures a graphics card has been given and has not finished. A page that hands it one picture after another, each
 * slower than the screen shows them, fills its line: then the browser itself waits, and the whole page stands still for
 * several pictures at once (founder's Mac, 2027-01-01: 72 ms). So a landscape looks here first, and leaves one of its
 * own pictures out when the card is behind: the page goes on moving.
 */

/** One is being drawn and one may wait. */
const MOST = 2;
/** A card that has said nothing for this long is asked no more about that picture. */
const LOST_MS = 400;

export class Line {
  private sent: { mark: WebGLSync; at: number }[] = [];

  constructor(private gl: WebGL2RenderingContext) {}

  /** A picture has just been handed over. */
  add(now = performance.now()) {
    const mark = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (mark) this.sent.push({ mark, at: now });
  }

  /** True while the card has as many as it may have. */
  full(now = performance.now()): boolean {
    const { gl, sent } = this;
    while (sent.length) {
      const [{ mark, at }] = sent;
      if (now - at < LOST_MS && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED) break;
      gl.deleteSync(mark);
      sent.shift();
    }
    return sent.length >= MOST;
  }
}
