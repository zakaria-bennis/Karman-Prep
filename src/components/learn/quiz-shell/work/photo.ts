// A photo of paper, made small enough to read once and no larger (founder, 2026-12-25). Drawing it again
// also leaves behind what a phone writes into a photo, such as where it was taken.
import type { Top } from "@/lib/quiz/check-work/read";

/** The longest side the reader looks at. */
const LONG = 1568;
/** Under what the server takes (workInput's picture, by-phone.ts PHOTO_BYTES). */
const MOST = 880_000;

export type Part = { x: number; y: number; w: number; h: number };

/** The part of a camera's picture that its view on the screen shows, so nothing unseen is ever sent. */
export function shownPart(video: { w: number; h: number }, view: { w: number; h: number }): Part {
  const scale = Math.max(view.w / video.w, view.h / video.h);
  const [w, h] = [view.w / scale, view.h / scale];
  return { x: (video.w - w) / 2, y: (video.h - h) / 2, w, h };
}

export function jpegOf(source: CanvasImageSource, from: Part): string | null {
  const scale = Math.min(1, LONG / Math.max(from.w, from.h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(from.w * scale);
  canvas.height = Math.round(from.h * scale);
  const pen = canvas.getContext("2d");
  if (!pen || !canvas.width || !canvas.height) return null;
  pen.drawImage(source, from.x, from.y, from.w, from.h, 0, 0, canvas.width, canvas.height);
  return urlOf(canvas);
}

function urlOf(canvas: HTMLCanvasElement): string | null {
  for (const quality of [0.85, 0.7, 0.5]) {
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.startsWith("data:image/jpeg") && url.length <= MOST) return url;
  }
  return null;
}

/** Quarter turns to the right that set the writing upright, by where its top points. */
const TURNS: Record<Top, number> = { up: 0, left: 1, down: 2, right: 3 };

async function turned(picture: string, top: Top): Promise<string | null> {
  const img = new Image();
  img.src = picture;
  await img.decode();
  const [w, h] = [img.naturalWidth, img.naturalHeight];
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = TURNS[top] % 2 ? [h, w] : [w, h];
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  pen.translate(canvas.width / 2, canvas.height / 2);
  pen.rotate((TURNS[top] * Math.PI) / 2);
  pen.drawImage(img, -w / 2, -h / 2);
  return urlOf(canvas);
}

/** Sends a photo to be read; one that lies on its side or upside down is turned and sent once more. */
export async function sendUpright<R>(
  picture: string,
  send: (picture: string) => Promise<R>,
  topOf: (said: R) => Top | undefined
): Promise<R> {
  const said = await send(picture);
  const top = topOf(said);
  const upright = top && (await turned(picture, top).catch(() => null));
  return upright ? send(upright) : said;
}

/** A photo from the phone's own camera; null when it cannot be opened. */
export async function jpegOfFile(file: File): Promise<string | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return jpegOf(img, { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight });
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The bytes of a picture, to send as a file. */
export function blobOf(url: string): Blob {
  const text = atob(url.slice(url.indexOf(",") + 1));
  return new Blob([Uint8Array.from(text, (c) => c.charCodeAt(0))], { type: "image/jpeg" });
}
