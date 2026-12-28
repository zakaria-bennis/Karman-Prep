// The door to the lesson films (server only). They stand in a storage of their own with no public address
// (LESSON_FILMS in wrangler.toml), so this is the only way in. A student who may watch gets a pass
// (film-actions.ts), good for two hours, and the site itself reads the file out to whoever holds it
// (api/lessons/film/[pass]). The names in storage are made with the secret as a second lock: this public
// repository, the page and the browser never hold one.
import { createHmac, timingSafeEqual } from "node:crypto";
import type { FilmEntry } from "./films";

export const FILM_PARTS = {
  mp4: "video/mp4",
  vtt: "text/vtt; charset=utf-8",
  jpg: "image/jpeg",
} as const;
export type FilmPart = keyof typeof FILM_PARTS;

/** Long enough to watch a film, stop and come back to it. The pass alone opens the film, so a passed-on one
 *  is soon worth nothing; a player whose pass has run out asks for another. */
const PASS_HOURS = 2;

const sign = (secret: string, text: string) =>
  createHmac("sha256", secret).update(text).digest("hex");

/** Where one part of a film stands in storage. scripts/lessons/build-films.mjs names the files the same way. */
export function filmKey(secret: string, film: string, stamp: string, part: FilmPart): string {
  return `lessons/${sign(secret, `file:${film}-${stamp}.${part}`)}.${part}`;
}

export function filmPass(
  secret: string,
  { film, stamp }: Pick<FilmEntry, "film" | "stamp">,
  part: FilmPart,
  now: number
): string {
  const what = [film, stamp, part, Math.floor(now / 1000) + PASS_HOURS * 3600].join(".");
  return `${what}.${sign(secret, `pass:${what}`)}`;
}

/** What a pass opens, or null when it is made up, changed or too old. */
export function readPass(
  secret: string,
  pass: string,
  now: number
): { key: string; part: FilmPart } | null {
  const m = /^([a-z0-9]{8})\.([0-9a-f]{8})\.(mp4|vtt|jpg)\.(\d{10})\.([0-9a-f]{64})$/.exec(pass);
  if (!m) return null;
  const [, film, stamp, part, until, seal] = m as unknown as string[];
  const right = sign(secret, `pass:${film}.${stamp}.${part}.${until}`);
  if (!timingSafeEqual(Buffer.from(right), Buffer.from(seal)) || Number(until) * 1000 < now)
    return null;
  return { key: filmKey(secret, film, stamp, part as FilmPart), part: part as FilmPart };
}

type Range = { offset: number; length?: number } | { suffix: number };
/** The storage, as far as the door needs it (the site's R2 binding has this shape). `size` is always the
 *  whole file's. A part the file has not is thrown back. */
export interface FilmStore {
  head(key: string): Promise<{ size: number } | null>;
  get(
    key: string,
    options?: { range: Range }
  ): Promise<{ size: number; body: ReadableStream } | null>;
}

/** The part of the file a player asks for, or undefined for all of it. */
export function askedRange(header: string | null): Range | undefined {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!m || (!m[1] && !m[2])) return undefined;
  if (!m[1]) return { suffix: Number(m[2]) };
  const offset = Number(m[1]);
  if (!m[2]) return { offset };
  return Number(m[2]) < offset ? undefined : { offset, length: Number(m[2]) - offset + 1 };
}

/** Reads a film out, whole or the part asked for: a player skips ahead by asking for a part, and Safari
 *  plays nothing without it. One look in storage for each request, since a skip makes one to three. */
export async function serveFilm(
  store: FilmStore,
  { key, part }: { key: string; part: FilmPart },
  rangeHeader: string | null
): Promise<Response> {
  const range = askedRange(rangeHeader);
  let found: Awaited<ReturnType<FilmStore["get"]>>;
  try {
    found = await store.get(key, range && { range });
  } catch (error) {
    const file = range ? await store.head(key) : null;
    const beyond = file && range && ("suffix" in range ? !range.suffix : range.offset >= file.size);
    if (!beyond) throw error;
    return new Response(null, {
      status: 416,
      headers: { "content-range": `bytes */${file.size}` },
    });
  }
  if (!found) return new Response(null, { status: 404 });
  const { size, body } = found;
  const from = !range ? 0 : "suffix" in range ? Math.max(0, size - range.suffix) : range.offset;
  const to =
    range && "length" in range && range.length ? Math.min(from + range.length, size) - 1 : size - 1;
  const headers: Record<string, string> = {
    "content-type": FILM_PARTS[part],
    "accept-ranges": "bytes",
    "cache-control": `private, max-age=${PASS_HOURS * 3600}`,
    "content-length": String(to - from + 1),
  };
  if (range) headers["content-range"] = `bytes ${from}-${to}/${size}`;
  return new Response(body, { status: range ? 206 : 200, headers });
}
