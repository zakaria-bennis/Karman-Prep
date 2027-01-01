// The messages that didn't send and the words still being typed, kept for this tab (sessionStorage) so that a
// reload doesn't lose them: each message is back in its chat as it was, to send again, and the words are back in
// the box. Kept for the one account they are of, and let go when another signs in.
import type { SharedQuestion } from "@/lib/chat/shared";
import { UNCHECKED } from "@/lib/moderation/unchecked";
import { follow, withLocal } from "./chatCopies";
import { outgoing } from "./chatOutgoing";
import { drafts, newId, store, type Msg, type Thread } from "./chatStore";

type Kept = Pick<Msg, "at" | "note" | "replyTo"> & {
  text: string;
  /** The message's own key, the same on every try: the server never keeps it twice (lib/chat/idempotency.ts). */
  key: string;
  question?: SharedQuestion;
  /** It was a photo. The browser can't keep that, so only that it didn't send is said. */
  photo?: true;
};
type Chats = Record<string, Kept[]>;
type Typed = Record<string, string>;
const KEY = "kp-chat-unsent";

let owner: string | null = null;
/** From before the reload, still to be put back: a chat's are once it is read. */
let waiting: Chats = {};
/** Messages on the page when another account signed in: not theirs. */
let others = new Set<string>();

/** It may be sent again. (One the check could not be reached for is kept by the server: chatOutgoing.ts.) */
const isUnsent = (m: Msg) => !!m.again && m.note !== UNCHECKED;
const asKept = (m: Msg): Kept => {
  const out = outgoing.get(m.id);
  return {
    text: m.text ?? "",
    at: m.at,
    note: m.note,
    key: out?.key ?? crypto.randomUUID(),
    question: out?.body.question,
    replyTo: m.replyTo,
    photo: m.photo ? true : undefined,
  };
};

const read = (): { who: string; chats: Chats; typed?: Typed } | null => {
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
    if (owner !== null) {
      others = new Set(store.get().threads.flatMap((t) => t.msgs.map((m) => m.id)));
      drafts.clear();
    }
    owner = who;
    const kept = read();
    const own = kept && kept.who === who ? kept : null;
    waiting = own?.chats ?? {};
    for (const [id, words] of Object.entries(own?.typed ?? {}))
      if (!drafts.get(id)) drafts.set(id, words);
    unsent.keep();
  },
  /** Puts away what has not been sent as it now stands. */
  keep: () => {
    const { live, threads } = store.get();
    const chats: Chats = { ...waiting };
    const typed: Typed = {};
    if (owner !== null) {
      if (live)
        for (const t of threads) {
          const here = t.msgs.filter((m) => isUnsent(m) && !others.has(m.id)).map(asKept);
          if (here.length) chats[t.id] = [...(chats[t.id] ?? []), ...here];
        }
      for (const [id, words] of drafts) if (words.trim()) typed[id] = words;
    }
    try {
      if (owner !== null && Object.keys({ ...chats, ...typed }).length)
        sessionStorage.setItem(KEY, JSON.stringify({ who: owner, chats, typed }));
      else sessionStorage.removeItem(KEY);
    } catch {
      // a browser that keeps nothing: the words are on the page until it is left
    }
  },
  /** Puts a chat's messages back in it, once it has been read: not one that had arrived after all. */
  back: (thread: Thread) => {
    const mine = waiting[thread.id];
    if (!mine) return;
    delete waiting[thread.id];
    const msgs = mine.map((k): Msg => {
      const msg: Msg = {
        id: newId(),
        from: "me",
        at: k.at,
        text: k.text,
        question: k.question,
        replyTo: k.replyTo,
        reactions: {},
        state: "sending",
      };
      const copies = follow(msg, null);
      copies.asked();
      if (k.photo)
        return {
          ...msg,
          // drawn as the word Photo
          photo: "data:,",
          state: "blocked",
          note: "Your photo didn't send. Choose it again.",
        };
      const body = { text: k.text, question: k.question, replyTo: k.replyTo };
      outgoing.set(msg.id, { mine: msg, body, copies, key: k.key ?? crypto.randomUUID() });
      return { ...msg, state: "blocked", note: k.note, again: true };
    });
    store.change(thread.id, (t) => ({ ...t, msgs: withLocal(t.msgs, msgs) }));
    unsent.keep();
  },
};
