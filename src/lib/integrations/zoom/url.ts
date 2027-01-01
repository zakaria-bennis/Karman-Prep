// ============================================================
// Zoom URL helpers.
// ============================================================

/** Extract the numeric meeting id from a Zoom join URL like
 *  `https://us02web.zoom.us/j/12345678901?pwd=...`. Returns null
 *  if the URL doesn't look like a Zoom join URL. */
export function extractZoomMeetingId(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = url.match(/zoom\.us\/[a-z]+\/(\d+)/i);
  return m ? m[1] : null;
}

/** A student's own way into their meeting (`tk`) as the meeting's plain link, for its tutor. Zoom lets a registered
 *  link in once at a time and under the student's name: a tutor who used it would stand for the student, and keep
 *  them out. By the plain link Zoom takes them for the host, by their own account. Any other link stays as it is. */
export function withoutRegistrant(link: string): string;
export function withoutRegistrant(link: string | null): string | null;
export function withoutRegistrant(link: string | null): string | null {
  const id = extractZoomMeetingId(link);
  if (!link || !id || !URL.canParse(link)) return link;
  const url = new URL(link);
  if (!url.searchParams.has("tk")) return link;
  const pwd = url.searchParams.get("pwd");
  return `${url.origin}/j/${id}${pwd ? `?pwd=${encodeURIComponent(pwd)}` : ""}`;
}
