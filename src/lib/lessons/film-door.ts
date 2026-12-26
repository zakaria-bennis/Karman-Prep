// The door to the lesson films (server only). The storage they stand in is open to anyone who knows a file's
// address, so their names there are long and made with a secret: this public repository, the page and the
// browser never hold one. A student who may watch gets a pass instead (film-actions.ts), good for some hours,
// and the site itself reads the file out to whoever holds it (api/lessons/film/[pass]).
import { createHmac, timingSafeEqual } from "node:crypto";
import type { FilmEntry } from "./films";

export const FILM_PARTS = {
  mp4: "video/mp4",
  vtt: "text/vtt; charset=utf-8",
  jpg: "image/jpeg",
} as const;
export type FilmPart = keyof typeof FILM_PARTS;

/** Long enough to watch, pause and come back to on the same day. */
const PASS_HOURS = 12;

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

export type Range = { offset: number; length?: number } | { suffix: number };
/** The storage, as far as the door needs it (the site's R2 binding has this shape). */
export interface FilmStore {
  head(key: string): Promise<{ size: number } | null>;
  get(key: string, options?: { range: Range }): Promise<{ body: ReadableStream } | null>;
}

/** The part of the file a player asks for: null for all of it, "bad" when the file has no such part. */
export function askedRange(
  header: string | null,
  size: number
): { from: number; to: number } | null | "bad" {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!m || (!m[1] && !m[2])) return null;
  const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const to = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return from >= size || to < from ? "bad" : { from, to };
}

/** Reads a film out, whole or the part asked for: a player skips ahead by asking for a part, and Safari
 *  plays nothing without it. */
export async function serveFilm(
  store: FilmStore,
  { key, part }: { key: string; part: FilmPart },
  rangeHeader: string | null
): Promise<Response> {
  const file = await store.head(key);
  if (!file) return new Response(null, { status: 404 });
  const headers: Record<string, string> = {
    "content-type": FILM_PARTS[part],
    "accept-ranges": "bytes",
    "cache-control": `private, max-age=${PASS_HOURS * 3600}`,
  };
  const range = askedRange(rangeHeader, file.size);
  if (range === "bad")
    return new Response(null, {
      status: 416,
      headers: { "content-range": `bytes */${file.size}` },
    });
  const length = range ? range.to - range.from + 1 : file.size;
  const found = await store.get(key, range ? { range: { offset: range.from, length } } : undefined);
  if (!found) return new Response(null, { status: 404 });
  headers["content-length"] = String(length);
  if (range) headers["content-range"] = `bytes ${range.from}-${range.to}/${file.size}`;
  return new Response(found.body, { status: range ? 206 : 200, headers });
}
