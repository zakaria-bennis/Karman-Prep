// The words of messages that didn't send, kept for this tab (sessionStorage) so that a reload doesn't lose them:
// they come back in that chat's box, to send or to clear. Kept for the one account they are of, and let go when
// another signs in.
import { MESSAGE_MAX } from "@/lib/chat/shared";
import { UNCHECKED } from "@/lib/moderation/unchecked";
import { store, type Msg, type Thread } from "./chatStore";

type Kept = { text: string; at: number };
type Chats = Record<string, Kept[]>;
const KEY = "kp-chat-unsent";
/** The browser's clock and the server's may be this far apart. */
const APART_MS = 10 * 60_000;

let owner: string | null = null;
/** From before the reload: still to be put back, and those now in a chat's box. */
let waiting: Chats = {};
let inBox: Chats = {};
/** Messages on the page when another account signed in: not theirs. */
let others = new Set<string>();

/** It may be sent again. (One the check could not be reached for is kept by the server: chatOutgoing.ts.) */
const isUnsent = (m: Msg) => !!m.again && !!m.text?.trim() && m.note !== UNCHECKED;

const read = (): { who: string; chats: Chats } | null => {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    return typeof kept?.who === "string" && kept.chats ? kept : null;
  } catch {
    return null;
  }
};

export const unsent = {
  /** Who is signed in: null for no one, undefined while it can't be told (then nothing is kept or given back). */
  account: (who: string | null | undefined) => {
    if (who === undefined || who === owner) return;
    if (owner !== null)
      others = new Set(store.get().threads.flatMap((t) => t.msgs.map((m) => m.id)));
    owner = who;
    const kept = read();
    waiting = kept && kept.who === who ? kept.chats : {};
    inBox = {};
    unsent.keep();
  },
  /** Puts away what has not been sent as it now stands. */
  keep: () => {
    const { live, threads } = store.get();
    const chats: Chats = {};
    const add = (id: string, more: Kept[] = []) => {
      if (more.length) chats[id] = [...(chats[id] ?? []), ...more];
    };
    if (owner !== null) {
      for (const from of [inBox, waiting]) for (const id of Object.keys(from)) add(id, from[id]);
      if (live)
        for (const t of threads)
          add(
            t.id,
            t.msgs
              .filter((m) => isUnsent(m) && !others.has(m.id))
              .map((m) => ({ text: m.text!, at: m.at }))
          );
    }
    try {
      if (Object.keys(chats).length)
        sessionStorage.setItem(KEY, JSON.stringify({ who: owner, chats }));
      else sessionStorage.removeItem(KEY);
    } catch {
      // a browser that keeps nothing: the words are on the page until it is left
    }
  },
  /** What goes back in this chat's box, once its messages are in: not one that had arrived after all. */
  back: (thread: Thread): string => {
    const arrived = (k: Kept) =>
      thread.msgs.some((m) => m.from === "me" && m.text === k.text && m.at > k.at - APART_MS);
    const rest = (waiting[thread.id] ?? []).filter((k) => !arrived(k));
    if (rest.length === 0) {
      if (waiting[thread.id]) {
        delete waiting[thread.id];
        unsent.keep();
      }
      return "";
    }
    // as many as one message holds; any others wait for the next time the chat is opened
    let words = rest[0]!.text;
    let n = 1;
    while (rest[n] && words.length + 1 + rest[n]!.text.length <= MESSAGE_MAX)
      words += `\n${rest[n++]!.text}`;
    inBox[thread.id] = rest.slice(0, n);
    waiting[thread.id] = rest.slice(n);
    unsent.keep();
    return words;
  },
  /** The box was sent or cleared. */
  done: (thread: string) => {
    if (!inBox[thread]) return;
    delete inBox[thread];
    unsent.keep();
  },
};
