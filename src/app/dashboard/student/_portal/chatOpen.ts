// The chat that was open last, kept for this tab, so that a reload or a look at another page comes back to it. The
// class chat must never stand there instead: an answer meant for one person would go to everybody.
import { ownKey } from "./browserKeys";
import type { Thread } from "./chatStore";

const KEY = "kp:chat-open";

/** A chat's own name, the same after a reload: by its class, or by the person. */
export const openKey = (t: Thread) =>
  t.channelId ? `${t.kind}:${t.channelId}` : (t.peerId ?? t.id);

/** null when none has been open; "" when the browser doesn't say. */
export function lastOpen(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem(ownKey(KEY));
  } catch {
    return "";
  }
}

export function keepOpen(key: string) {
  try {
    sessionStorage.setItem(ownKey(KEY), key);
  } catch {
    // storage blocked: lastOpen says that it is not known
  }
}
