"use client";

// Chat (founder, 2026-11-16; his answers are in the project's notes; the messages are kept in
// chatStore.ts). A Cohort student has Announcements, the class chat, their tutor, and any classmate
// they write to. A Private student has their tutor only, so there is no list.
// With room, the chats are listed at the left and the open one is at the right. On a phone the list
// has the page, and a chat opened from it takes the page, with the way back in the title row.
import gsap from "gsap";
import { useEffect, useRef, useState, type ReactNode } from "react";
import ChatThread, { ClosedLine, Face, Here, TutorTag, gist } from "./ChatThread";
import { classFaces, chat, meet, personOf, useChat, type Presence, type Thread } from "./chatStore";
import { connectLive } from "./chatLive";
import { keepOpen, lastOpen, openKey } from "./chatOpen";
import { unsent } from "./chatUnsent";
import DidntLoad from "./DidntLoad";
import { useBackSteps } from "./backSteps";
import { TabSkeleton } from "./TabSkeleton";
import { useClerkWho } from "./play/useClerkWho";
import { usePortalData } from "./portalData";
import styles from "./chat.module.css";
import { Karman } from "@/components/portal/karman/Karman";
import { calm } from "./homeworkMotion";
import lib from "./library.module.css";
import kit from "@/components/portal-kit/kit.module.css";
import type { Trail } from "./MistakeLog";
import { timeOfDay } from "./progressStats";
import { daysBetween } from "@/lib/dates/calendar-days";
import { warningWords } from "@/lib/chat/standing-words";
import { CONTACT } from "@/lib/marketing/offer";
import { CHAT_WAITS } from "@/lib/portal/placement-pending";

const when = (at: number) => {
  const d = new Date(at);
  // calendar days, not 24-hour steps: a day the clocks change is 23 or 25 hours long
  const days = daysBetween(d, new Date());
  return days === 0
    ? timeOfDay(d.getHours() * 60 + d.getMinutes())
    : days === 1
      ? "Yesterday"
      : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

/** The class chat's three faces fan out from one pile when Chat is opened. */
const fan = (el: HTMLElement | null) => {
  if (!el || calm() || el.dataset.fanned) return;
  el.dataset.fanned = "";
  gsap.fromTo(
    el.children,
    { x: (i) => -i * 12, rotate: (i) => -24 + i * 10, scale: 0.6 },
    {
      x: 0,
      rotate: 0,
      scale: 1,
      duration: 0.7,
      stagger: 0.09,
      delay: 0.15,
      ease: "back.out(2.2)",
      clearProps: "transform",
    }
  );
};

function Row({
  thread,
  open,
  presence,
  onOpen,
}: {
  thread: Thread;
  open: boolean;
  presence: Presence;
  onOpen: () => void;
}) {
  const last = thread.msgs[thread.msgs.length - 1];
  return (
    <li>
      <button
        type="button"
        className={styles.item}
        aria-current={open || undefined}
        onClick={onOpen}
      >
        {thread.kind === "news" ? (
          <span className={styles.horn} aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20">
              <path d="M4 10v4h3l7 4V6l-7 4zM17 9.500a3.500 3.500 0 0 1 0 5" />
            </svg>
          </span>
        ) : thread.kind === "class" ? (
          <span
            className={styles.faces}
            data-talking={thread.typing ? "" : undefined}
            ref={fan}
            aria-hidden="true"
          >
            {classFaces().map((who) => (
              <Face key={who} who={who} size={24} />
            ))}
          </span>
        ) : (
          <Face who={thread.with ?? "tutor"} size={40} />
        )}
        <span className={styles.words}>
          <b>
            {thread.name}
            {thread.kind === "tutor" && (
              <>
                <TutorTag />
                {!thread.closed && <Here presence={thread.presence ?? presence} dot />}
              </>
            )}
          </b>
          <span>
            {thread.typing
              ? "Writing"
              : last?.state === "blocked"
                ? "Not sent"
                : last
                  ? `${last.from === "me" ? "You: " : ""}${gist(last)}`
                  : thread.closed
                    ? "Closed"
                    : thread.notLoaded
                      ? "Didn't load"
                      : thread.kind === "news" && !thread.canPost
                        ? "Nothing yet"
                        : "Say hello"}
          </span>
        </span>
        <span className={styles.end}>
          {last && <small>{when(last.at)}</small>}
          {thread.unread > 0 && <i aria-label={`${thread.unread} unread`}>{thread.unread}</i>}
        </span>
      </button>
    </li>
  );
}

export default function Chat({
  rail,
  alone: one,
  onTrail,
  openWith = null,
  begins = true,
  onChoose,
  peer = "Classmate",
  names,
  noteOn,
  above = null,
  beside = null,
}: {
  rail: boolean;
  /** A Private student: one chat, with their tutor. */
  alone: boolean;
  onTrail: (trail: Trail | null) => void;
  /** Open on the private chat with this person (clerk id, and the name to show if the chat is new),
   *  begun if there is none yet: the tutor portal's Message on a student's page. */
  openWith?: { id: string; name: string } | null;
  /** False when a chat was asked for and isn't there: none is open then, rather than another. */
  begins?: boolean;
  /** Another chat was chosen from the list than the one asked for. */
  onChoose?: () => void;
  /** Who the other person in a private chat is: a tutor's are their students. */
  peer?: "Classmate" | "Student";
  /** People called otherwise than the chat names them, by clerk id: two of a tutor's students with one short name. */
  names?: ReadonlyMap<string, string>;
  /** What to say over the private chat with this person (clerk id). */
  noteOn?: (clerkId: string) => ReactNode;
  /** Over the list: the tutor portal's parents. */
  above?: ReactNode;
  /** A chat that is not one of these, open in their place: a parent's. `close` shows these again. */
  beside?: { name: string; pane: ReactNode; close: () => void } | null;
}) {
  const { threads: all, presence, paused, warning, tutorReviews, inQuiz, live, peers } = useChat();
  const threads = names?.size
    ? all.map((t) => {
        const name = t.peerId && names.get(t.peerId);
        return name ? { ...t, name } : t;
      })
    : all;
  // a Private student may have a class as well, with its chat and its tutor: then there is a list
  const twoTutors = threads.filter((t) => t.kind === "tutor").length > 1;
  const alone = one && !twoTutors && !threads.some((t) => t.kind === "class");
  // signed in, with a class chat: the messages are the real ones. Otherwise the stand-ins stay.
  const portal = usePortalData();
  const signedIn = portal !== null;
  /** They paid for a tutor: the empty page says when the chat with theirs opens. */
  const tutored = portal?.plan === "cohort" || portal?.plan === "private";
  const [tried, setTried] = useState(false);
  // the first read failed: said with a way to read again (attempt), never "No chats yet"
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // the chats are this account's, so they wait to know who is signed in; a browser that never loads the
  // sign-in script (an ad blocker) is still signed in by its cookie, and stops waiting (useClerkWho.ts)
  const { ready: known, who } = useClerkWho();
  useEffect(() => {
    if (!known) return;
    chat.account(who);
    let stop: (() => void) | null = null;
    let gone = false;
    setFailed(false);
    setTried(false);
    void connectLive(() => gone)
      .catch(() => "failed" as const)
      .then((s) => {
        if (s === "failed") {
          if (!gone) setFailed(true);
          return;
        }
        if (gone) s?.();
        else stop = s;
        if (!gone) setTried(true);
      });
    return () => {
      gone = true;
      stop?.();
    };
  }, [known, who, attempt]);
  // what didn't send is kept through a reload, for this account only (the server's word of who it is comes first:
  // it is there without the sign-in script)
  const account = portal?.viewer ?? who;
  useEffect(() => {
    if (!known) return;
    unsent.account(account);
    unsent.keep();
  }, [known, account, all]);
  /** The chat that is open, by openKey: its place in the list may become another person's. */
  const [openId, setOpenId] = useState<string | null>(null);
  const openPerson = (id: string) => {
    chat.open(id);
    setOpenId(id);
  };
  const [starting, setStarting] = useState(false);
  // asked to open one person's chat: once the live chats are in, so an existing chat is found
  // rather than a second begun
  // keyed on the person, so a second Message for another student opens that student's chat
  const wanted = openWith?.id ?? null;
  const wantedName = openWith?.name ?? null;
  useEffect(() => {
    if (!wanted || !tried) return;
    // a chat begun here takes the roster's name, not the raw id, when Chat has not met the person
    if (wantedName && !personOf(wanted)) meet(wanted, wantedName);
    openPerson(wanted);
  }, [wanted, wantedName, tried]);
  // with room the chat that was open last is open again, after a reload or another page, and never in the place of one
  // that was asked for and isn't there
  const [last] = useState(lastOpen);
  const back = rail && !alone && begins && !openId && !wanted && !beside ? last : null;
  const again = back && threads.some((t) => openKey(t) === back) ? back : undefined;
  // one begun and not yet written in is not in the list
  const fresh = back && !again && tried && peers.includes(back) ? back : null;
  useEffect(() => {
    if (again) setOpenId(again);
    else if (fresh) openPerson(fresh);
  }, [again, fresh]);
  // where none has been open, the class chat to begin with
  // (a tutor of several classes has several, and one with only Private students none: then the first chat)
  // never in the place of one that was: an answer meant for one person would go to the whole class
  const [chosen, setChosen] = useState(last !== null);
  if (!chosen && (wanted || beside || !begins)) setChosen(true);
  const first = threads.find((t) => t.kind === "class") ?? threads[0];
  // (one that is no longer there counts as none: a page drawn before the real chats came had opened a sample one)
  const there = threads.find((t) => openKey(t) === openId);
  const begin = rail && !alone && !there && !chosen ? first : undefined;
  // kept: another chat that comes to the top of the list does not take its place
  const beginId = begin && openKey(begin);
  useEffect(() => {
    if (beginId) setOpenId(beginId);
  }, [beginId]);
  // the one asked for is opened at once when it is here already
  const soon = wanted && !tried && rail ? threads.find((t) => t.peerId === wanted) : undefined;
  const shown = beside ? undefined : alone ? threads[0] : (soon ?? there ?? begin);
  const shownKey = shown && live && !alone ? openKey(shown) : null;
  useEffect(() => {
    if (!shownKey) return;
    keepOpen(shownKey);
    setChosen(true);
  }, [shownKey]);
  const onPhone = !rail && !alone && (beside ?? shown);
  useBackSteps({
    owner: "chat",
    on: !rail && !alone,
    open: openId ? [openId] : [],
    show: ([id]) => setOpenId(id ?? null),
  });

  const leave = beside?.close;
  const trail = onPhone ? onPhone.name : null;
  useEffect(() => {
    onTrail(
      trail === null ? null : { name: trail, back: "Chat", go: leave ?? (() => setOpenId(null)) }
    );
    return () => onTrail(null);
  }, [trail, leave, onTrail]);

  // "New chat" is left by pressing anywhere outside it, or Escape: there is no button to close it
  const freshBox = useRef<HTMLDivElement>(null);
  // the names open under the button, which stands at the end of the list: with many chats, out of sight
  useEffect(() => {
    if (!starting) return;
    freshBox.current?.scrollIntoView?.({ block: "start" });
    freshBox.current?.querySelector<HTMLElement>("li button")?.focus({ preventScroll: true });
  }, [starting]);
  useEffect(() => {
    if (!starting) return;
    const away = (e: PointerEvent) =>
      !freshBox.current?.contains(e.target as Node) && setStarting(false);
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setStarting(false);
      freshBox.current?.querySelector("button")?.focus();
    };
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", key);
    };
  }, [starting]);

  /** They have a class, and its chat is not there: never made yet, or they have no seat yet. */
  const noClassChat =
    live &&
    tried &&
    (portal?.plan === "cohort" || portal?.inClass) &&
    !threads.some((t) => t.kind === "class");
  // a chat opened from the list takes the focus with it: to its box, or on a touch screen, where that would bring
  // the keyboard up, to the chat itself
  const pane = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);
  const [presses, setPresses] = useState(0);
  useEffect(() => {
    if (!pressed.current) return;
    pressed.current = false;
    const open = pane.current?.querySelector("section");
    const keyboard = window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;
    ((keyboard && open?.querySelector("textarea")) || open)?.focus({ preventScroll: true });
  }, [presses, beside?.name]);
  const strangers = peers.filter((id) => !threads.some((t) => t.with === id));

  if (signedIn && failed && !beside)
    return (
      <div className={`${lib.library} ${styles.chat}`}>
        <DidntLoad onRetry={() => setAttempt((n) => n + 1)} />
      </div>
    );
  // the first read is still on its way: the page's own placeholder, never an empty sliver of glass
  if (signedIn && !tried && threads.length === 0 && !beside) return <TabSkeleton tab="chat" />;
  // a signed-in student with no class chat and no tutor yet: say so plainly
  if (signedIn && tried && threads.length === 0 && !above)
    return (
      <div className={`${lib.library} ${styles.chat}`}>
        <p className={`${lib.glass} ${styles.shut}`}>
          No chats yet
          {tutored && (
            <small>
              {CHAT_WAITS} <a href={`mailto:${CONTACT.support}`}>{CONTACT.support}</a>
            </small>
          )}
        </p>
      </div>
    );

  // the only chat they had is one a refund has closed
  if (strangers.length === 0 && threads.length > 0 && threads.every((t) => t.closed && !t.msgs[0]))
    return (
      <div className={`${lib.library} ${styles.chat}`}>
        <p className={`${lib.glass} ${styles.shut}`}>
          <ClosedLine matching={alone} />
        </p>
      </div>
    );

  // in a skill set, a quiz or an exam there is no chat, and nothing of it to see
  if (inQuiz)
    return (
      <div className={`${lib.library} ${styles.chat}`}>
        <p className={`${lib.glass} ${styles.shut}`}>Chat is closed during a quiz</p>
      </div>
    );
  return (
    <div
      className={`${lib.library} ${styles.chat}`}
      data-alone={alone || undefined}
      data-open={onPhone ? "" : undefined}
    >
      {!alone && !onPhone && (
        <section
          className={`${lib.glass} ${styles.list}`}
          aria-label="Chats"
          onClickCapture={() => (pressed.current = true)}
        >
          {above}
          <ul>
            {threads.map((t) => (
              <Row
                key={t.id}
                thread={t}
                open={rail && shown?.id === t.id}
                presence={presence}
                onOpen={() => {
                  setOpenId(openKey(t));
                  setChosen(true);
                  onChoose?.();
                  setPresses((n) => n + 1);
                  setStarting(false);
                  leave?.();
                }}
              />
            ))}
          </ul>
          {noClassChat && <p className={styles.hours}>Your class chat isn&rsquo;t ready yet.</p>}
          {/* a classmate not yet written to */}
          {strangers.length > 0 && !paused && (
            <div ref={freshBox} className={styles.fresh}>
              <button
                type="button"
                className={`${kit.quiet} ${styles.start}`}
                aria-expanded={starting}
                onClick={() => {
                  setStarting(!starting);
                }}
              >
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M12 5.500v13M5.500 12h13" />
                </svg>
                New chat
              </button>
              {starting && (
                <ul>
                  {strangers.map((id) => (
                    <li key={id}>
                      <button
                        type="button"
                        className={styles.item}
                        onClick={() => {
                          openPerson(id);
                          setChosen(true);
                          onChoose?.();
                          setPresses((n) => n + 1);
                          setStarting(false);
                        }}
                      >
                        <Face who={id} size={32} />
                        <span className={styles.words}>
                          <b>{names?.get(id) ?? personOf(id)?.name ?? id}</b>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}
      {/* the check has caught answer-sharing once: the student is told, plainly, one time */}
      {warning && (
        <div className={styles.warn} role="alertdialog" aria-modal="true" aria-label="A warning">
          <div>
            {/* Karman, stern: brows down, shaking his head no (founder, 2026-11-16) */}
            <Karman feeling="stern" size={140} narrow={130} />
            <h2>That was flagged</h2>
            <p>{warningWords(tutorReviews)}</p>
            <button type="button" className={kit.go} autoFocus onClick={() => chat.heard()}>
              I understand
            </button>
          </div>
        </div>
      )}
      {beside && (
        <div ref={pane} className={`${lib.glass} ${styles.pane}`}>
          {beside.pane}
        </div>
      )}
      {rail && !alone && !beside && !shown && (
        <div className={`${lib.glass} ${styles.pane}`}>
          {wanted && !tried ? (
            <p className={styles.none} role="status">
              Loading
            </p>
          ) : (
            <p className={styles.none}>Choose a chat</p>
          )}
        </div>
      )}
      {shown && (
        <div ref={pane} className={`${lib.glass} ${styles.pane}`}>
          <ChatThread
            key={openKey(shown)}
            thread={shown}
            presence={presence}
            paused={paused}
            tutorReviews={tutorReviews}
            live={live}
            ready={!live || tried}
            peer={peer}
            matching={alone}
            twoTutors={twoTutors}
            note={shown.kind === "dm" && shown.peerId ? noteOn?.(shown.peerId) : null}
          />
        </div>
      )}
    </div>
  );
}
