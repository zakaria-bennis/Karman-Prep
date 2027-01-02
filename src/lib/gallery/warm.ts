/*
 * The first picture of anything is slow: the graphics card builds its program only when it is first drawn, a tenth to a
 * quarter of a second each on a visitor's first time here (measured 2026-12-29 on an M2 Pro), and an exhibit has up to
 * twenty. So every part is drawn once ahead of time, out of sight, and only while the visitor stands: a step from one
 * exhibit to the next has the card to itself.
 */
import type { Camera, Mesh, Object3D, WebGLRenderTarget, WebGLRenderer } from "three";

/** One part, where it will be drawn (null is the screen), and the camera for it. */
export interface Coat {
  part: Object3D;
  target: WebGLRenderTarget | null;
  camera: Camera;
}

/** What only has its shape to send is quick: so many milliseconds of it go into one picture. */
const QUICK_MS = 4;

export class Warmer {
  private queue: Coat[] = [];
  /** The last part is still with the graphics card. */
  private sent: WebGLSync | null = null;
  private done: (() => void)[] = [];
  /** The programs the card has built, and for which kind of picture. */
  private built = new WeakMap<object, Set<string>>();
  private still = true;
  private waiting: (() => void)[] = [];

  constructor(private renderer: WebGLRenderer) {}

  /** Whether the visitor stands. */
  rest(still: boolean) {
    this.still = still;
    if (still) for (const go of this.waiting.splice(0)) go();
  }

  /** Any long piece of work waits here until the visitor stands. */
  calm = (): Promise<void> =>
    this.still ? Promise.resolve() : new Promise((go) => this.waiting.push(go));

  /** True while something waits for its first picture. */
  get busy() {
    return this.queue.length > 0 || !!this.sent;
  }

  /** Draws all of these once, one new program in every picture; done when the graphics card has them all. */
  heat(parts: Coat[]): Promise<void> {
    this.queue.push(...parts);
    return new Promise((done) => this.done.push(done));
  }

  /** The next part, once the card is through with the last. Whatever it leaves behind is wiped by the picture after it. */
  step() {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (this.sent) {
      const through = gl.getSyncParameter(this.sent, gl.SYNC_STATUS) !== gl.UNSIGNALED;
      if (!through && !gl.isContextLost()) return;
      gl.deleteSync(this.sent);
      this.sent = null;
      if (!this.queue.length) return this.finish();
    }
    if (!this.still || !this.queue.length) return;
    const end = performance.now() + QUICK_MS;
    while (this.queue.length && !this.draw(this.queue.shift()!) && performance.now() < end);
    this.sent = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    if (!this.sent && !this.queue.length) this.finish();
  }

  /** True when the card had to build a program for it. */
  private draw({ part, target, camera }: Coat): boolean {
    const { renderer } = this;
    const seen = part.visible;
    part.visible = true;
    renderer.setRenderTarget(target);
    renderer.render(part, camera);
    renderer.setRenderTarget(null);
    part.visible = seen;
    const { currentProgram: program } = renderer.properties.get((part as Mesh).material) as {
      currentProgram?: object;
    };
    const kind = target ? `${target.texture.format} ${target.texture.type}` : "screen";
    const kinds = program && this.built.get(program);
    if (kinds?.has(kind)) return false;
    if (kinds) kinds.add(kind);
    else if (program) this.built.set(program, new Set([kind]));
    return true;
  }

  private finish() {
    for (const done of this.done.splice(0)) done();
  }

  /** Nothing waits any longer. */
  dispose() {
    this.queue = [];
    this.sent = null;
    this.finish();
    this.rest(true);
  }
}

/** Work that waits its turn: one thing at a time, with long enough in between for the page on the screen to draw a picture
 *  of its own. */
export function oneByOne(): () => Promise<void> {
  let last = Promise.resolve();
  return () => (last = last.then(() => new Promise((go) => setTimeout(go, 20))));
}
