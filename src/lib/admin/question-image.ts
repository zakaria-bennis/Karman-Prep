// The one check on a question image an admin uploads (a new image, or the Inspector's replacement).
// The file lands in the public bucket under the type it claims, so only plain image types are taken:
// an SVG or HTML file would be served as a page. The textbook image upload uses the same limits.
import { bytesAreType } from "@/lib/uploads/image-bytes";

export const QUESTION_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
export const QUESTION_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

/** Throws when the file is not a PNG, JPEG, GIF or WebP image of 10 MB or less. */
export function assertQuestionImage(file: { type: string; size: number }): void {
  if (!QUESTION_IMAGE_TYPES.has(file.type)) throw new Error("Use a PNG, JPEG, GIF or WebP image");
  if (file.size > QUESTION_IMAGE_MAX_BYTES) throw new Error("Images must be 10 MB or smaller");
}

/** The same, and the file's own bytes must be the image type it claims (src/lib/uploads/image-bytes.ts). */
export async function assertQuestionImageFile(file: File): Promise<void> {
  assertQuestionImage(file);
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (!bytesAreType(head, file.type)) throw new Error("That file isn't the image it says it is");
}

/** The videos an admin may upload for a lesson; anything else could be served as a page. */
export const LESSON_VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
