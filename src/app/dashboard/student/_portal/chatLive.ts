// Chat with real messages (founder, 2026-11-16: "connect the new chat page to the live chat").
// When a student is signed in and has a class chat or a tutor, the page's store is filled from the
// live chat's own routes, and what is sent goes through them, so the real checks run on every
// message, picture and question. Signed out, the page keeps its stand-ins.
//   Live: Announcements, the class chat, the chat with the tutor (answered by the assistant after
//   hours), private chats with classmates, photos, questions, reactions, replies, typing dots,
//   unread marks, Delivered and Read, and the check's own words when a message is stopped (with the
//   warning and the pause).
// Every few seconds while it is open and in view the page asks one small question: is there anything new, and who
// is typing? Only then are the chats read (founder's crowd, 2027-01-01: five thousand at once). A server that does
// not answer is asked less and less often, so a crowd does not hold it down.
import { DANGER_STOPPED } from "@/lib/moderation/danger";
import { PHOTO_ERROR, preparePhoto } from "@/lib/chat/photo";
import { CHAT_CLOSED } from "@/lib/chat/shared";
import { UNCHECKED } from "@/lib/moderation/unchecked";
import { follow, withLocal } from "./chatCopies";
import { outgoing, shownRows, type Outgoing } from "./chatOutgoing";
import { layNewest, layOlder, type Page } from "./chatPages";
import { meet, newId, store, type Msg, type Remote, type Thread } from "./chatStore";
import {
  json,
  post,
  quietly,
  shown,
  UUID,
  type ClassMessage,
  type DirectMessage,
  type Me,
  type Peer,
  type SendAnswer,
  type ThreadEntry,
} from "./chatWire";

const TICK_MS = 3000;
/** The longest wait between two questions to a server that does not answer. */
const SLOWEST_MS = 30_000;
const ME_MS = 60_000;
const PEERS_MS = 300_000;
/** Fills the store from the live chat and keeps it fresh. Returns how to stop, or null when there is
 *  no live chat to show (signed out, or neither a class chat nor a tutor), in which case nothing is
 *  touched. `gone` says the page that asked has been left: a first read still on its way then takes
 *  nothing from the page that came after it. */
export async function connectLive(
  gone: () => boolean = () => false
): Promise<(() => void) | null | "failed"> {
  const first = await json<Me>("/api/chat/me").catch(() => null);
  // the read itself failed (the network, or the server): said as such, never "No chats yet"
  if (!first || (!first.ok && first.status >= 500)) return "failed";
  if (gone() || !first.ok || !first.body.selfUuid) return null;
  let me = first.body;
  if (!me.classes?.length && !me.tutor && !me.staff && !me.tutorClosed) {
    // no class and no tutor now: the chats they had are still theirs to read
    const old = await json<{ threads?: ThreadEntry[] }>("/api/chat/dm/threads").catch(() => null);
    if (!old || old.status >= 500) return "failed";
    if (gone() || !old.body.threads?.length) return null;
  }
  const selfUuid = first.body.selfUuid;
  let classes = me.classes ?? [];
  const staff = !!me.staff;
  /** One class (a student) keeps the plain names; a tutor's several classes are told apart. */
  const idOf = (kind: "news" | "class", channelId: string) =>
    classes.length > 1 ? `${kind}-${channelId}` : kind;

  /** Classmates by the name the class chat shows, so a person is the same face in every chat. */
  const byName = new Map<string, string>();
  let peers: Peer[] = [];
  let peersAt = 0;
  let meAt = Date.now();
  let begun = false;
  let openId: string | null = null;
  let typedAt = 0;
  /** Set when the page lets go of this connection: a read already on its way when it stops writes
   *  nothing, so it can never put one account's chats back after another has signed in. */
  let stopped = false;
  const own = {
    set: (patch: Parameters<typeof store.set>[0]) => {
      if (!stopped && !gone()) store.set(patch);
    },
    change: (...args: Parameters<typeof store.change>) => {
      if (!stopped && !gone()) store.change(...args);
    },
  };
  const know = (...args: Parameters<typeof meet>) => {
    if (!stopped && !gone()) meet(...args);
  };
  /** When the student last wrote to the tutor after hours: the assistant is writing back. */
  let assistantSince = 0;
  /** Where each private chat stood when it was last fetched: its newest message, and how many are unread. The count
   *  tells of a message let through after a review: it is older than the newest one, which stays the same. */
  const stamps = new Map<string, string>();
  const stampOf = (e?: ThreadEntry) => (e ? `${e.lastMessageAt} ${e.unreadCount}` : "");
  /** Class messages already counted, so a new one from someone else adds to the unread mark. */
  const seen = new Set<string>();
  const unread: Record<string, number> = {};
  /** The marks as the server counts them: a chat read on another device loses its mark here too. */
  const marks = () => {
    for (const c of classes) {
      unread[idOf("class", c.id)] = me.marks?.[c.id]?.chat ?? 0;
      unread[idOf("news", c.id)] = me.marks?.[c.id]?.announcements ?? 0;
    }
  };
  marks();
  /** What is held of each chat, by its id: a class chat's holds its announcements too. */
  const classPages = new Map<string, Page<ClassMessage>>();
  const directPages = new Map<string, Page<DirectMessage>>();
  /** What the server last said of the person's chats (Me.news). */
  let news = me.news ?? null;
  let loadedAt = 0;

  const tutorId = () => me.tutor?.clerkId ?? null;
  const presence = () => (me.afterHours ? "after" : me.tutor?.here ? "online" : "offline");

  type Found<T> = { messages?: T[]; nextBefore?: string | null; closed?: boolean };
  const pageOf = <T>(body: Found<T>): Page<T> => ({
    rows: body.messages ?? [],
    more: body.nextBefore ?? null,
  });
  /** The address of a chat's messages: the newest, or those before a page. */
  const from = (thread: Pick<Thread, "kind" | "channelId" | "peerId">, before?: string | null) =>
    (thread.channelId
      ? `/api/chat/messages?channelId=${encodeURIComponent(thread.channelId)}&limit=80` +
        (thread.kind === "news" ? "&only=announcements" : "")
      : `/api/chat/dm?withUserId=${encodeURIComponent(thread.peerId ?? "")}&limit=60`) +
    (before ? `&before=${encodeURIComponent(before)}` : "");

  const directShown = (id: string, peerId: string) =>
    shownRows(
      (directPages.get(id)?.rows ?? []).filter(
        (m) => m.sender_id === selfUuid || m.moderation_status !== "rejected"
      ),
      (m) =>
        shown(
          m,
          m.from_assistant ? "assistant" : m.sender_id === selfUuid ? "me" : peerId,
          !!m.read_at
        ),
      store.get().threads.find((t) => t.id === id)?.msgs
    );
  const who = (m: ClassMessage) => {
    if (m.is_self) return "me";
    // the tutor is known by the account that wrote it
    if ((m.from_tutor || m.message_type === "announcement") && tutorId()) return tutorId()!;
    if (m.sender) {
      know(m.sender, m.display_name, m.from_tutor ? "tutor" : undefined);
      return m.sender;
    }
    const known = m.sender === null ? undefined : byName.get(m.display_name);
    if (known && known !== tutorId()) return known;
    know(`name:${m.display_name}`, m.display_name, m.from_tutor ? "tutor" : undefined);
    return `name:${m.display_name}`;
  };
  const classShown = (id: string, kind: "news" | "class", onPage: Msg[] | undefined) =>
    shownRows(
      (classPages.get(id)?.rows ?? []).filter(
        (m) =>
          (m.message_type === "announcement") === (kind === "news") &&
          // someone else's stopped message is not shown at all
          (m.is_self || m.moderation_status !== "rejected")
      ),
      (m) => shown(m, who(m)),
      onPage
    );

  /** A refund closed this chat: its messages leave the page, but not the words that say where to get help. */
  const helping = (t?: Thread) => (t?.msgs ?? []).filter((m) => m.note === DANGER_STOPPED);
  const shut = (id: string) =>
    own.change(id, (t) => ({ ...t, closed: true, loaded: true, unread: 0, msgs: helping(t) }));

  /** The reads of each chat, numbered: on a slow line an older answer may come in after a newer one. */
  let reads = 0;
  const newest = new Map<string, number>();
  /** Whether this read is the newest of its kind to have come back; it is then the one to beat. */
  const inOrder = (what: string, read: number) => {
    if (read < (newest.get(what) ?? 0)) return false;
    newest.set(what, read);
    return true;
  };

  const refresh = async (thread: Thread) => {
    if (!thread.peerId) return;
    const read = ++reads;
    // a failed read leaves it not loaded: the next question tries again (below)
    const { ok, body } = await json<Found<DirectMessage>>(from(thread)).catch(() => ({
      ok: false,
      body: {} as Found<DirectMessage>,
    }));
    if ((!ok && !body.closed) || !inOrder(thread.id, read)) return;
    if (!ok) return shut(thread.id);
    const page = pageOf(body);
    const held = layNewest(directPages.get(thread.id), page) ?? layNewest(undefined, page)!;
    directPages.set(thread.id, held);
    const msgs = directShown(thread.id, thread.peerId);
    if (msgs.some((m) => m.from === "assistant" && m.at >= assistantSince)) assistantSince = 0;
    own.change(thread.id, (t) => ({
      ...t,
      msgs: withLocal(msgs, t.msgs),
      loaded: true,
      closed: false,
      more: !!held.more,
    }));
  };

  /** Reads what the page shows; false when a part of it could not be read. */
  const load = async (): Promise<boolean> => {
    const now = Date.now();
    const read = ++reads;
    let counted = false;
    if (now - meAt > ME_MS) {
      const again = await json<Me>("/api/chat/me").catch(() => null);
      if (again?.ok && again.body.selfUuid) {
        me = again.body;
        classes = me.classes ?? [];
        counted = true;
      }
      meAt = now;
    }
    if (me.tutor) know(me.tutor.clerkId, me.tutor.name, "tutor");
    // a tutor has people to write to without a class as well
    if ((classes.length > 0 || me.staff) && now - peersAt > PEERS_MS) {
      const res = await json<{ peers?: Peer[] }>("/api/chat/cohort-members");
      if (res.ok) {
        peers = res.body.peers ?? [];
        peersAt = now;
        for (const p of peers) {
          know(p.clerkId, p.displayName);
          byName.set(p.displayName, p.clerkId);
        }
      }
    }
    const [classResults, threadsRes] = await Promise.all([
      Promise.all(
        classes.map(async (c) => {
          const res = await json<Found<ClassMessage>>(from({ kind: "class", channelId: c.id }));
          if (!res.ok) return null;
          const page = pageOf(res.body);
          const all = layNewest(classPages.get(idOf("class", c.id)), page);
          // announcements are read by themselves once, and again after a gap: the newest page of a class that
          // writes a lot holds none of them. After that they are followed on that page.
          const had = all && classPages.get(idOf("news", c.id));
          if (had) return { page, all, own: null };
          const own = await json<Found<ClassMessage>>(
            from({ kind: "news", channelId: c.id })
          ).catch(() => null);
          return {
            page,
            all: all ?? layNewest(undefined, page)!,
            own: own?.ok ? pageOf(own.body) : ("failed" as const),
          };
        })
      ),
      json<{ threads?: ThreadEntry[] }>("/api/chat/dm/threads"),
    ]);
    if (!inOrder("all", read)) return true;

    // on a first read, live chats already here are this account's own (chat.account lets others' go)
    const before = begun || store.get().live ? store.get().threads : [];
    const kept = (id: string) => before.find((t) => t.id === id);
    const threads: Thread[] = [];
    /** What came in the chat that is open: it has been seen, so the server is told once. */
    let readNow = false;

    // the counts just read hold everything up to now
    if (counted) marks();
    classes.forEach((channel, at) => {
      const classRes = classResults[at];
      const newsId = idOf("news", channel.id);
      const classId = idOf("class", channel.id);
      // a read that failed keeps what was shown, rather than emptying the chat until the next poll
      const missed = !classRes;
      if (classRes) {
        const { page, all, own } = classRes;
        classPages.set(classId, all);
        const heldNews = own === "failed" ? undefined : (own ?? classPages.get(newsId));
        if (heldNews) {
          const fresh = page.rows.filter((m) => m.message_type === "announcement");
          const older = heldNews.rows.filter((m) => !page.rows.some((r) => r.id === m.id));
          classPages.set(newsId, {
            rows: layNewest(undefined, { rows: [...older, ...fresh], more: null })!.rows,
            more: heldNews.more,
          });
        }
      }
      /** The announcements were not read: what was shown stays. */
      const noNews = missed || classRes?.own === "failed";
      const rows = (classRes?.page.rows ?? []).filter(
        (m) => m.is_self || m.moderation_status !== "rejected"
      );
      for (const m of rows) {
        if (seen.has(m.id)) continue;
        seen.add(m.id);
        if (begun && !counted && !m.is_self && m.moderation_status === "approved") {
          const key = m.message_type === "announcement" ? newsId : classId;
          unread[key] = (unread[key] ?? 0) + 1;
          if (key === openId) readNow = true;
        }
      }
      const latest = noNews ? [] : classShown(newsId, "news", kept(newsId)?.msgs);
      const talk = missed ? [] : classShown(classId, "class", kept(classId)?.msgs);
      if (openId === newsId) unread[newsId] = 0;
      if (openId === classId) unread[classId] = 0;
      threads.push(
        {
          id: newsId,
          kind: "news",
          name: classes.length > 1 ? `Announcements, ${channel.name}` : "Announcements",
          canPost: staff,
          channelId: channel.id,
          loaded: !noNews || !!kept(newsId)?.loaded,
          msgs: noNews ? (kept(newsId)?.msgs ?? []) : withLocal(latest, kept(newsId)?.msgs),
          unread: unread[newsId] ?? 0,
          more: !!classPages.get(newsId)?.more,
        },
        {
          id: classId,
          kind: "class",
          name: channel.name || "Class chat",
          channelId: channel.id,
          loaded: !missed || !!kept(classId)?.loaded,
          msgs: missed ? (kept(classId)?.msgs ?? []) : withLocal(talk, kept(classId)?.msgs),
          unread: unread[classId] ?? 0,
          more: !!classPages.get(classId)?.more,
          typing: kept(classId)?.typing,
        }
      );
    });

    const entries = threadsRes.ok ? (threadsRes.body.threads ?? []) : [];
    const fromEntry = (id: string, kind: Thread["kind"], name: string, peerId: string): Thread => {
      const entry = entries.find((t) => t.otherClerkId === peerId);
      // a new tutor's chat takes nothing from the one it replaces
      const was = kept(id);
      const old = was?.peerId === peerId ? was : undefined;
      return {
        id,
        kind,
        name,
        with: peerId,
        peerId,
        loaded: old?.loaded ?? !entry,
        unread: openId === id ? 0 : (entry?.unreadCount ?? 0),
        typing: old?.typing,
        closed: old?.closed,
        more: old?.more,
        notLoaded: entry?.notLoaded,
        // until it is opened, its last message stands for it in the list
        msgs: old?.loaded
          ? old.msgs
          : entry?.lastMessagePreview
            ? [
                {
                  id: `last-${id}`,
                  from: entry.lastFromMe ? "me" : peerId,
                  at: new Date(entry.lastMessageAt).getTime(),
                  text: entry.lastMessagePreview,
                  reactions: {},
                },
              ]
            : [],
      };
    };
    if (me.tutor) threads.push(fromEntry("tutor", "tutor", me.tutor.name, me.tutor.clerkId));
    else if (me.tutorClosed)
      threads.push({
        id: "tutor",
        kind: "tutor",
        name: kept("tutor")?.name ?? "Your tutor",
        with: kept("tutor")?.with,
        closed: true,
        loaded: true,
        unread: 0,
        msgs: helping(kept("tutor")),
      });
    for (const entry of entries) {
      if (entry.otherClerkId === tutorId()) continue;
      know(entry.otherClerkId, entry.displayName);
      threads.push(
        fromEntry(`dm-${entry.otherClerkId}`, "dm", entry.displayName, entry.otherClerkId)
      );
    }
    // a chat begun here and not yet written in is kept
    for (const t of before)
      if (t.kind === "dm" && t.peerId && !threads.some((x) => x.id === t.id)) threads.push(t);

    own.set({
      live: true,
      threads,
      peers: peers.map((p) => p.clerkId),
      presence: presence(),
      // the server's answer on each read is the truth: a pause the tutor lifted ends here too
      paused: !!me.paused,
      ...(me.paused ? { tutorReviews: me.tutorReviews !== false } : {}),
    });
    begun = true;
    const seenNow = threads.find((t) => t.id === openId);
    if (seenNow?.peerId) {
      // only when something new came: one the server leaves unread would be told on every read
      const entry = entries.find((e) => e.otherClerkId === seenNow.peerId);
      readNow = !!entry?.unreadCount && stamps.get(seenNow.id) !== stampOf(entry);
    }
    if (seenNow && readNow && !stopped && !gone()) remote.read(seenNow);

    // private chats that are open, or have something new, are brought up to date
    await Promise.all(
      threads
        // the open chat is read again until it loads, so one failed read never leaves it on
        // "Loading" (a Private student has no other chat to go to)
        .filter((t) => t.peerId && (t.loaded || t.id === openId))
        .filter((t) => {
          const stamp = stampOf(entries.find((e) => e.otherClerkId === t.peerId));
          const changed = stamps.get(t.id) !== stamp;
          stamps.set(t.id, stamp);
          return changed || t.id === openId;
        })
        .map(refresh)
    );
    loadedAt = Date.now();
    return threadsRes.ok && classResults.every((r) => r && r.own !== "failed");
  };

  /** Where a chat is, as the presence route names it. */
  const placeOf = (thread: Thread | undefined) =>
    !thread || thread.kind === "news"
      ? null
      : thread.channelId
        ? { channelId: thread.channelId }
        : thread.peerId
          ? { withClerkId: thread.peerId }
          : null;

  /** Says that the person is here and where they type; hears who is typing, and whether anything is new.
   *  Null when the server did not answer. */
  const beat = async (): Promise<{ news?: string } | null> => {
    const thread = store.get().threads.find((t) => t.id === openId);
    const place = placeOf(thread);
    const res = await post<{ typing?: { clerkId: string; name: string }[]; news?: string }>(
      "/api/chat/presence",
      { typing: place && Date.now() - typedAt < TICK_MS + 1000 ? place : null, watch: place }
    ).catch(() => null);
    if (!res?.ok) return null;
    if (!thread || !place) return res.body;
    const other = res.body.typing?.[0];
    if (other) know(other.clerkId, other.name);
    const waiting =
      thread.kind === "tutor" && assistantSince > 0 && Date.now() - assistantSince < 45_000;
    const typing = other ? other.clerkId : waiting ? "assistant" : undefined;
    own.change(thread.id, (t) => (t.typing === typing ? t : { ...t, typing }));
    return res.body;
  };

  /** Asks whether anything is new, and reads the chats when there is. False when the server did not answer. */
  const look = async (sent = false): Promise<boolean> => {
    const said = await beat();
    // without an answer the chats are read all the same, more seldom: the question alone may be what fails
    const open = store.get().threads.find((t) => t.id === openId);
    const due =
      sent ||
      said?.news === undefined ||
      said.news !== news ||
      Date.now() - loadedAt >= ME_MS ||
      (!!open?.peerId && !open.loaded && !open.closed);
    if (!due) return true;
    const ok = await load();
    // what could not be read is read again at the next question
    news = ok ? (said?.news ?? null) : null;
    return !!said && ok;
  };

  const remote: Remote = {
    earlier: async (thread) => {
      const pages: Map<string, Page<ClassMessage> | Page<DirectMessage>> = thread.channelId
        ? classPages
        : directPages;
      // a page may hold nothing of this chat (announcements stand between a class's messages): then the next
      for (let tries = 0; tries < 5; tries++) {
        const held = pages.get(thread.id);
        if (!held?.more) return true;
        const res = await json<Found<ClassMessage & DirectMessage>>(from(thread, held.more)).catch(
          () => null
        );
        if (!res?.ok) return false;
        const now = pages.get(thread.id) as Page<ClassMessage & DirectMessage>;
        // the chat was read anew meanwhile and begins elsewhere
        if (now.more !== held.more) continue;
        const page = pageOf(res.body);
        for (const m of page.rows) seen.add(m.id);
        (pages as Map<string, Page<ClassMessage & DirectMessage>>).set(
          thread.id,
          layOlder(now, page)
        );
        const was = store.get().threads.find((t) => t.id === thread.id)?.msgs;
        const msgs = thread.channelId
          ? classShown(thread.id, thread.kind === "news" ? "news" : "class", was)
          : directShown(thread.id, thread.peerId!);
        own.change(thread.id, (t) => ({
          ...t,
          msgs: withLocal(msgs, t.msgs),
          more: !!page.more,
        }));
        if (msgs.length > (was?.length ?? 0)) return true;
      }
      return true;
    },
    open: (thread) => {
      openId = thread.id;
      if (thread.peerId && !thread.loaded) void refresh(thread);
      return () => {
        if (openId === thread.id) openId = null;
      };
    },
    read: (thread) => {
      if (thread.kind === "news" || thread.kind === "class") {
        unread[thread.id] = 0;
        if (thread.channelId)
          quietly(
            post("/api/chat/read", {
              channelId: thread.channelId,
              scope: thread.kind === "news" ? "announcements" : "chat",
            })
          );
      } else if (thread.peerId) {
        quietly(post("/api/chat/dm/read", { withClerkId: thread.peerId }));
      }
    },
    typing: () => {
      typedAt = Date.now();
    },
    react: (thread, msgId, how) => {
      if (!UUID.test(msgId)) return;
      quietly(
        post("/api/chat/react", {
          kind: thread.channelId ? "channel" : "dm",
          messageId: msgId,
          reaction: how,
        })
      );
    },
    send: (thread, body) => {
      const mine: Msg = {
        id: newId(),
        from: "me",
        at: Date.now(),
        text: body.text ?? "",
        photo: body.photo ? URL.createObjectURL(body.photo) : undefined,
        question: body.question,
        replyTo: body.replyTo,
        reactions: {},
        state: "sending",
      };
      typedAt = 0;
      const now = store.get().threads.find((t) => t.id === thread.id);
      // a chat not read yet cannot tell an old message from a new one
      const copies = follow(mine, now?.loaded ? now.msgs : null);
      own.change(thread.id, (t) => ({ ...t, msgs: [...t.msgs, mine] }));
      const out: Outgoing = { mine, body, copies, key: crypto.randomUUID() };
      outgoing.set(mine.id, out);
      void deliver(thread, out);
    },
    again: (thread, msgId) => {
      const out = outgoing.get(msgId);
      const has = () =>
        store
          .get()
          .threads.find((t) => t.id === thread.id)
          ?.msgs.find((m) => m.id === msgId);
      // one that is on its way already is not sent a second time
      if (!out || has()?.state !== "blocked" || !has()?.again) return;
      out.copies.again(out.mine, thread.loaded ? thread.msgs : null);
      own.change(thread.id, (t) => ({
        ...t,
        msgs: t.msgs.map((m) => (m.id === msgId ? out.mine : m)),
      }));
      void (async () => {
        // it may be there already (its answer was lost, or it was sent again from another tab): the chat is read
        // first, and a message found there has taken this one's place
        await (thread.peerId ? refresh(thread) : load()).catch(() => {});
        if (has()) await deliver(thread, out);
      })();
    },
  };

  /** Sends a message to the chat: the first time, or again as it was. */
  const deliver = async (thread: Thread, out: Outgoing) => {
    const { mine, body, copies } = out;
    // said also once the page has been left: it would stay "Sending" when they come back
    const mark = (patch: Partial<Msg>) =>
      store.change(thread.id, (t) => ({
        ...t,
        msgs: t.msgs.map((m) => (m.id === mine.id ? { ...m, ...patch } : m)),
      }));
    /** One hidden behind a copy that was not its own is shown again. */
    const show = (back: Msg | null) =>
      back && own.change(thread.id, (t) => ({ ...t, msgs: withLocal(t.msgs, [back]) }));
    /** Not sent, and said so: also when another's copy had been taken for this one. Words the check stopped
     *  are not offered again; a message it could not be reached for is. */
    const failed = (note: string, stopped = false) => {
      const as = { state: "blocked" as const, note, ...(stopped ? {} : { again: true as const }) };
      mark(as);
      show(copies.refused({ ...mine, ...as }, stopped));
    };
    /** No answer came back: it may have been kept all the same. */
    const lost = (note: string) => {
      const as = { state: "blocked" as const, note, again: true as const };
      copies.lost({ ...mine, ...as });
      mark(as);
    };
    try {
      if (body.photo && !out.path) {
        const form = new FormData();
        form.append("file", await preparePhoto(body.photo));
        const up = await json<{ path?: string; error?: string }>("/api/chat/upload", {
          method: "POST",
          body: form,
        });
        if (!up.ok || !up.body.path)
          return failed(
            up.body.error ?? "The photo could not be uploaded.",
            // not a picture, or too big: the same one again would fail again
            up.status === 400 || up.status === 413
          );
        out.path = up.body.path;
      }
      const extras = {
        content: body.text ?? "",
        mediaUrls: out.path ? [out.path] : [],
        sendKey: out.key,
        ...(body.question ? { question: body.question } : {}),
        ...(body.replyTo && UUID.test(body.replyTo) ? { parentMessageId: body.replyTo } : {}),
      };
      copies.asked();
      const sent = await post<SendAnswer>(
        thread.channelId ? "/api/chat/send" : "/api/chat/dm",
        thread.channelId
          ? {
              channelId: thread.channelId,
              messageType: thread.kind === "news" ? "announcement" : "cohort_message",
              ...extras,
            }
          : { recipientId: thread.peerId, ...extras }
      );
      if (sent.ok && !sent.body.rejected) {
        outgoing.delete(mine.id);
        mark({ state: "sent" });
        show(copies.arrived((sent.body.message as { id?: string } | undefined)?.id));
        if (thread.kind === "tutor" && me.afterHours) assistantSince = Date.now();
        stamps.delete(thread.id);
        return quietly(look(true));
      }
      if (sent.body.closed && sent.body.error === CHAT_CLOSED) return shut(thread.id);
      const said =
        typeof sent.body.message === "string"
          ? sent.body.message
          : (sent.body.error ?? "Not sent.");
      // with no words of Karman's own it broke on the way, and may have been kept before that
      if (sent.body.rejected || sent.body.error)
        failed(said, sent.body.rejected && said !== UNCHECKED);
      else lost(said);
      // kept with what the server last said of this student, or the next read would forget it
      if (sent.body.paused) me = { ...me, paused: true, tutorReviews: sent.body.tutorReviews };
      if (sent.body.warning || sent.body.paused)
        own.set({
          warning: !!sent.body.warning,
          tutorReviews: sent.body.tutorReviews !== false,
          paused: !!sent.body.paused || store.get().paused,
        });
    } catch (error) {
      // a photo that can't be used says why itself; a lost connection has only the browser's words
      const why = error instanceof Error && !(error instanceof TypeError) ? error.message : "";
      if (why === PHOTO_ERROR) return failed(why, true);
      lost(
        why ||
          (navigator.onLine === false
            ? "You're offline. Send it again when you're back."
            : "That didn't send. Try again in a minute.")
      );
    }
  };

  store.remote(remote);
  await load();
  let timer: number | undefined;
  /** How many questions in a row had no answer. */
  let silent = 0;
  const wait = () => {
    if (stopped) return;
    // not in step with everyone else who opened their chat at the same minute
    const ms = Math.min(TICK_MS * 2 ** silent, SLOWEST_MS) * (1 - Math.random() * 0.2);
    timer = window.setTimeout(async () => {
      if (!document.hidden) silent = (await look().catch(() => false)) ? 0 : silent + 1;
      wait();
    }, ms);
  };
  wait();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    store.release(remote);
  };
}
