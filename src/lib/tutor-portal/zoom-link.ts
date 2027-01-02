// The Zoom link a tutor's students join with, out of what was pasted: the link alone or Zoom's whole invitation.
// Null for anything that opens no meeting, such as zoom.us by itself. Pure, safe on the client and the server.

export const NOT_A_MEETING =
  "That isn't a Zoom meeting link. It looks like https://zoom.us/j/ and a number.";

/** Zoom's own sites: zoom.us and zoom.com with any name before them, and Zoom for Government. */
const HOST = /(^|\.)(zoom\.(us|com)|zoomgov\.com)$/;

/** /j/ a meeting, /w/ a webinar, /s/ the host's own link, each with its number; /my/ a personal room; /wc/ the
 *  same in the browser; and the page where a meeting's guests register. */
const MEETING =
  /^\/(?:[jws]\/\d{9,12}|my\/[\w.-]+|wc\/(?:\d{9,12}|(?:join|start)\/\d{9,12}|my\/[\w.-]+)|(?:meeting|webinar)\/register\/[\w-]+)(?:\/|$)/;

export function zoomMeetingIn(pasted: string): string | null {
  for (const word of pasted.split(/[\s<>"']+/)) {
    // with its https://, or copied without
    const bare = (/https?:\/\/.*/i.exec(word)?.[0] ?? word.replace(/^[([]+/, ""))
      .replace(/^https?:\/\//i, "")
      .replace(/[.,;)\]]+$/, "");
    if (!/^[^/]+\//.test(bare) || !URL.canParse(`https://${bare}`)) continue;
    const url = new URL(`https://${bare}`);
    if (HOST.test(url.hostname) && !url.port && !url.username && MEETING.test(url.pathname))
      return url.href;
  }
  return null;
}
