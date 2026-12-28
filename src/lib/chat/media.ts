// ============================================================
// What counts as a chat picture, and how one is kept.
//
// A picture in chat is a file the sender uploaded through
// /api/chat/upload, in the private chat-media bucket. A message
// keeps the file's path ("<clerk id>/<name>.jpg"); a link that
// opens it is signed each time it is read (pictures.ts), so a
// picture never stops loading. Messages sent before 2026-12-27
// kept a signed link that ran out after 30 days: the path is
// read out of it.
//
// No other address is accepted: one on some other site could
// show the moderation check one picture and the class another,
// since whoever runs that site can change what it serves.
// ============================================================

/** How many pictures one message may carry. */
export const MAX_PICTURES = 4;

/** How long a link to a picture opens it, in seconds. */
export const PICTURE_LINK_SECONDS = 60 * 60;

const SIGNED = "/storage/v1/object/sign/chat-media/";
const PATH = /^[\w-]+\/[\w-]+(?:\.\w+)?$/;

/** The path of a picture in Karman's own chat-media bucket, from the path itself or from a signed link
 *  to it. Null for anything else. */
export function chatMediaPath(
  kept: string,
  storageBase: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL
): string | null {
  if (PATH.test(kept)) return kept;
  if (!storageBase) return null;
  try {
    const given = new URL(kept);
    if (given.protocol !== "https:" || given.origin !== new URL(storageBase).origin) return null;
    if (!given.pathname.startsWith(SIGNED)) return null;
    const path = decodeURIComponent(given.pathname.slice(SIGNED.length));
    return PATH.test(path) ? path : null;
  } catch {
    return null;
  }
}

/** Whether the path is in this account's own folder. The server signs a link for whoever reads the
 *  message, so a sender may only send what they uploaded themselves. */
export const isOwnPicture = (path: string, clerkId: string) => path.startsWith(`${clerkId}/`);

/** The chat asks for its messages every few seconds, and each answer signs its links afresh. A picture
 *  already on the page keeps the link it has for half that link's life, so it is not downloaded again
 *  at every answer. */
export function steadyLinks(now: () => number = Date.now) {
  const held = new Map<string, { link: string; at: number }>();
  return (link: string): string => {
    const file = link.split("?")[0];
    const had = held.get(file);
    if (had && now() - had.at < (PICTURE_LINK_SECONDS / 2) * 1000) return had.link;
    held.set(file, { link, at: now() });
    return link;
  };
}
