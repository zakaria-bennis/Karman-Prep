// A photo of paper, made small enough to read once and no larger (founder, 2026-12-25). Drawing it again
// also leaves behind what a phone writes into a photo, such as where it was taken.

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
  for (const quality of [0.85, 0.7, 0.5]) {
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.startsWith("data:image/jpeg") && url.length <= MOST) return url;
  }
  return null;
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
