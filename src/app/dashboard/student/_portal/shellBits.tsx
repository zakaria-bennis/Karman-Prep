// Small pieces of the portal's frame, kept out of page.tsx.
import { useAuth } from "@clerk/nextjs";
import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { chat, presenceNow, store, useChat, waiting } from "./chatStore";
import { post, type Me as ChatMe } from "./chatWire";
import type { Plan } from "./plans";
import { useClerkWho } from "./play/useClerkWho";
import { useSettings } from "./settingsStore";
import styles from "./shell.module.css";

/** The student's picture: their own once they set one (Settings, Profile), drawn inside the same
 *  square so every circle that holds it stays as it is. Until then, Karman's plain one: a soft violet
 *  sky and a figure, its head at the circle's middle (never the fox). */
export function Me() {
  const { photo } = useSettings();
  // its own id: the picture is drawn more than once in a page (the bar, the rail's profile)
  const sky = `kp-me-sky-${useId().replace(/:/g, "")}`;
  if (photo)
    return (
      <svg viewBox="0 0 34 34" width="34" height="34">
        <image href={photo} width="34" height="34" preserveAspectRatio="xMidYMid slice" />
      </svg>
    );
  return (
    <svg viewBox="0 0 34 34" width="34" height="34">
      <defs>
        <linearGradient id={sky} x1="0.2" y1="0" x2="0.5" y2="1">
          <stop offset="0" stopColor="#9a86ea" />
          <stop offset="0.6" stopColor="#8a8fe6" />
          <stop offset="1" stopColor="#62c4e8" />
        </linearGradient>
      </defs>
      <rect width="34" height="34" fill={`url(#${sky})`} />
      <circle cx="17" cy="15.500" r="5.600" fill="#3b3a6e" fillOpacity="0.88" />
      <path
        d="M5 35c0-7.200 5.200-10.600 12-10.600S29 27.800 29 35Z"
        fill="#3b4f78"
        fillOpacity="0.85"
      />
    </svg>
  );
}

/** What is waiting in Chat, on its icon: a small red mark with how many messages there are, and
 *  nothing at all when everything has been read or the student is in a quiz (founder, 2026-11-16).
 *  It sits on the corner of the blue bubble, inside the icon's own box, so it does not move when
 *  the menu opens. */
export function Unread() {
  const count = waiting(useChat());
  if (count === 0) return null;
  return (
    <i className={styles.badge} aria-label={`${count} unread`}>
      {count > 9 ? "9+" : count}
    </i>
  );
}

/** How many messages wait for the student, in the class chat, Announcements and their private chats, and what the
 *  server then says of their chats (Me.news); null when it could not be read (a mark is a nicety: Chat itself says
 *  when it didn't load). */
async function waitingNow(): Promise<{ count: number; news?: string } | null> {
  const read = async <T,>(url: string) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  };
  try {
    const [me, own] = await Promise.all([
      read<Pick<ChatMe, "news"> & { unread?: { chat: number; announcements: number } }>(
        "/api/chat/me"
      ),
      read<{ threads?: { unreadCount: number }[] }>("/api/chat/dm/threads"),
    ]);
    const shared = (me.unread?.chat ?? 0) + (me.unread?.announcements ?? 0);
    return {
      count: (own.threads ?? []).reduce((sum, t) => sum + t.unreadCount, shared),
      news: me.news,
    };
  } catch {
    return null;
  }
}

/** How often the mark is looked at again, and the least between two looks. */
const LOOK_MS = 60_000;
const LEAST_MS = 15_000;

/** Chat begins as the plan has it (a Cohort student has every kind of chat, a Private student their
 *  tutor only), and knows whether the tutor's hours are over. */
export function useChatPlan(plan: Plan, real = false, hasChat = false, page = "") {
  const { isLoaded, userId } = useAuth();
  const { ready, who } = useClerkWho(real && hasChat);
  // before anything is painted: another account's chats, left in this tab, are let go
  useLayoutEffect(() => {
    if (isLoaded) chat.account(userId ?? null);
  }, [isLoaded, userId]);
  useEffect(() => {
    // a signed-in student sees only their real chats, never the design page's
    if (real) chat.empty();
    else if (plan !== "practice") chat.start(plan);
    chat.presence(presenceNow());
  }, [plan, real]);
  // the mark on Chat's icon, outside Chat: counted when the portal has settled, then looked at again about once a
  // minute, and when the page is looked at again or left for another. Each look is the one small question Chat itself
  // asks, and the messages are counted again only when something is new (thousands of students are here at once).
  // A browser that never loads the sign-in script is still signed in by its cookie, as in Chat itself
  const look = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!real || !hasChat || !ready || who === null) return;
    let gone = false;
    let last = 0;
    let news: string | undefined;
    const elsewhere = () => !gone && !store.connected() && !store.get().inQuiz;
    const count = async () => {
      if (document.hidden || !elsewhere() || Date.now() - last < LEAST_MS) return;
      last = Date.now();
      if (news !== undefined) {
        const said = await post<Pick<ChatMe, "news">>("/api/chat/presence", {}).catch(() => null);
        if (!said?.ok || said.body.news === news) return;
      }
      const now = await waitingNow();
      if (!now || !elsewhere()) return;
      news = now.news;
      store.set({ first: now.count, away: true });
    };
    const again = () => void count();
    let every: number | undefined;
    const settled = window.setTimeout(() => {
      again();
      look.current = again;
      every = window.setInterval(again, LOOK_MS);
      document.addEventListener("visibilitychange", again);
      window.addEventListener("focus", again);
    }, 2500);
    return () => {
      gone = true;
      look.current = null;
      window.clearTimeout(settled);
      window.clearInterval(every);
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("focus", again);
    };
  }, [real, hasChat, ready, who]);
  useEffect(() => look.current?.(), [page]);
}

/** Demo switches for Chat: someone writes, the tutor announces, or it is after the tutor's hours. */
export function ChatDemo({ plan }: { plan: Plan }) {
  const { presence, inQuiz, paused } = useChat();
  const next = { online: "offline", offline: "after", after: "online" } as const;
  return (
    <>
      {plan === "cohort" && (
        <>
          <button
            type="button"
            onClick={() => chat.arrive("class", "sam", "anyone free to study at 5?")}
          >
            New message
          </button>
          <button
            type="button"
            onClick={() => chat.arrive("news", "tutor", "Class moves to 7:30 PM this Thursday.")}
          >
            Announcement
          </button>
        </>
      )}
      <button type="button" onClick={() => chat.presence(next[presence])}>
        Tutor: {presence === "after" ? "after hours" : presence}
      </button>
      <button type="button" aria-pressed={inQuiz} onClick={() => chat.quiz(!inQuiz)}>
        In a quiz
      </button>
      {paused && (
        <button type="button" onClick={() => chat.approve()}>
          Tutor approves
        </button>
      )}
    </>
  );
}
