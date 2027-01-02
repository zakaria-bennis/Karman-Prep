// A file on its way to private storage, in parts (src/app/api/teach/part). A lesson's parts go while it is still being
// taught. A part that was lost goes again, after a while or as soon as the connection is back, so nothing starts over.
import type { Arrived } from "@/lib/apply/rules";

/** `full`: this device lost a part before it was sent. `gone`: the application is not open here any more. */
export type Trouble = "gone" | "type" | "size" | "long" | "short" | "full";
export type Ended = { file: Arrived } | { trouble: Trouble };
type Whole = (count: number) => Promise<{ file: Arrived } | { trouble: Trouble } | "again">;

const wait = (ms: number) =>
  new Promise<void>((done) => {
    const on = () => {
      clearTimeout(id);
      removeEventListener("online", on);
      done();
    };
    const id = setTimeout(on, ms);
    addEventListener("online", on);
  });

export class SendParts {
  private rest = new Blob();
  private parts: Blob[] = [];
  private ended = false;
  private off = false;
  private wake: () => void = () => {};
  private asking: XMLHttpRequest | null = null;
  private size = 0;
  private gone = 0;

  constructor(
    private readonly id: string,
    private readonly part: number,
    /** Once all parts are there. */
    private readonly whole: Whole,
    private readonly moved: () => void
  ) {}

  /** More of it: a second of a recording, or a whole file. */
  add(piece: Blob) {
    this.size += piece.size;
    this.rest = new Blob([this.rest, piece]);
    while (this.rest.size > this.part) {
      this.parts.push(this.rest.slice(0, this.part));
      this.rest = this.rest.slice(this.part);
    }
    this.wake();
  }
  end() {
    if (this.rest.size) this.parts.push(this.rest);
    this.ended = true;
    this.wake();
  }
  /** It is not wanted any more. */
  drop() {
    this.off = true;
    this.asking?.abort();
    this.wake();
  }
  /** Bytes sent, of bytes known. */
  get progress(): [number, number] {
    return [Math.min(this.gone, this.size), this.size];
  }

  private put(n: number, bytes: ArrayBuffer) {
    return new Promise<number>((done) => {
      const r = new XMLHttpRequest();
      this.asking = r;
      const before = this.gone;
      r.open("PUT", `/api/teach/part?file=${this.id}&n=${n}`);
      r.timeout = 180_000;
      r.upload.onprogress = (e) => {
        this.gone = before + e.loaded;
        this.moved();
      };
      r.onloadend = () => {
        this.gone = r.status === 200 ? before + bytes.byteLength : before;
        this.moved();
        done(r.status);
      };
      r.send(bytes);
    });
  }

  /** Runs until it is there, dropped, or refused. Null: dropped. */
  async run(): Promise<Ended | null> {
    for (let n = 1, tries = 0; !this.off; ) {
      const part = this.parts[n - 1];
      if (!part) {
        if (!this.ended) {
          await new Promise<void>((done) => (this.wake = done));
          continue;
        }
        const said = await this.whole(this.parts.length).catch(() => "again" as const);
        if (this.off) return null;
        if (said !== "again") return said;
      } else {
        const bytes = await part.arrayBuffer().catch(() => null);
        if (this.off) return null;
        if (!bytes) return { trouble: "full" };
        const status = await this.put(n, bytes);
        if (this.off) return null;
        if (status === 200) {
          n += 1;
          tries = 0;
          continue;
        }
        if (status === 413) return { trouble: "size" };
        if (status === 422) return { trouble: "type" };
        if (status === 400 || status === 403 || status === 404) return { trouble: "gone" };
      }
      tries += 1;
      await wait(Math.min(30_000, 1000 * 2 ** Math.min(tries, 5)) * (0.7 + Math.random() * 0.6));
    }
    return null;
  }
}
