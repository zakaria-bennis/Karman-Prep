// What an uploaded image really is, read from its first bytes. The type a browser sends with a file
// is only what the file's name suggests, and anyone can send any type; every image upload (chat
// photos, question and textbook images) keeps the file only when its bytes are the type it claims.
export type RasterImageType = "image/png" | "image/jpeg" | "image/gif" | "image/webp";

const starts = (bytes: Uint8Array, sig: readonly number[], at = 0) =>
  bytes.length >= at + sig.length && sig.every((b, i) => bytes[at + i] === b);

/** The image type the bytes begin with, or null when they are none of PNG, JPEG, GIF or WebP. */
export function imageTypeOf(bytes: Uint8Array): RasterImageType | null {
  if (starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts(bytes, [0x47, 0x49, 0x46, 0x38])) return "image/gif"; // "GIF8"
  // "RIFF" .... "WEBP"
  if (starts(bytes, [0x52, 0x49, 0x46, 0x46]) && starts(bytes, [0x57, 0x45, 0x42, 0x50], 8))
    return "image/webp";
  return null;
}

/** True when the bytes are the image type the upload claimed. */
export function bytesAreType(bytes: ArrayBuffer | Uint8Array, claimed: string): boolean {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return imageTypeOf(view) === claimed;
}
