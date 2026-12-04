// The one check on a question image an admin uploads (a new image, or the Inspector's replacement).
// The file lands in the public bucket under the type it claims, so only plain image types are taken:
// an SVG or HTML file would be served as a page. The textbook image upload uses the same limits.
export const QUESTION_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
export const QUESTION_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

/** Throws when the file is not a PNG, JPEG, GIF or WebP image of 10 MB or less. */
export function assertQuestionImage(file: { type: string; size: number }): void {
  if (!QUESTION_IMAGE_TYPES.has(file.type)) throw new Error("Use a PNG, JPEG, GIF or WebP image");
  if (file.size > QUESTION_IMAGE_MAX_BYTES) throw new Error("Images must be 10 MB or smaller");
}
