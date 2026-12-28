// What a note may say about where it was written. Both fields come from the browser of whoever wrote the
// note (a helper too), are opened or shown in the founder's studio, and are written into the brief a
// coding agent reads. So they are checked when a note is saved (schemas.ts) and again when one is read
// (rows.ts), which covers a note saved before the check existed.

/** An address on this site and nowhere else: one leading slash, then no space, backtick, backslash, quote
 *  or angle bracket. A note's address is opened in the studio's frame and written into the brief, so
 *  "//another.site" (which a browser reads as another site) and a line break are both refused. */
export function isSitePath(path: string): boolean {
  if (!/^\/(?![/\\])[^\s`\\<>"\u0000-\u001f\u007f]*$/.test(path)) return false;
  try {
    return new URL(path, "https://site.invalid").origin === "https://site.invalid";
  } catch {
    return false;
  }
}

/** One line of plain words: no line break, backtick or angle bracket. */
export const ONE_LINE = /^[^\u0000-\u001f\u007f`<>]*$/;

/** A saved address as it may be opened: itself, or the home page when it is not one of this site's. */
export const safeSitePath = (path: string): string => (isSitePath(path) ? path : "/");

/** A saved "seen as" line as it may be shown: anything that is not plain words taken out. */
export const safeOneLine = (words: string): string =>
  words.replace(/[\u0000-\u001f\u007f`<>]/g, " ");
