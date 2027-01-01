"use client";

// One chat, in the manner of iMessage (founder, 2026-11-16): the student's own messages are blue and
// at the right, everyone else's gray and at the left, with a name over a classmate's in the class
// chat. Pressing a message opens its reactions and Reply. Under the student's last message in a
// private chat it says Delivered, then Read. Whoever is writing shows as three bobbing dots.
// Under the messages is the place to write, with a photo and a question to attach.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { EMOJI, EmojiArt, FIRST, said, stirEmoji } from "./ChatEmoji";
import { Card, PhotoView, QuestionPicker, QuestionView } from "./ChatQuestions";
import {
  drafts,
  classFaces,
  personOf,
  chat,
  type Msg,
  type Presence,
  type Shared,
  type Thread,
} from "./chatStore";
import styles from "./chat.module.css";
import { FullWords } from "./ChatFull";
import { unsent } from "./chatUnsent";
import { useChatKeys } from "./useChatKeys";
import { useChatScroll } from "./useChatScroll";
import { timeOfDay } from "./progressStats";
import { tutorBack } from "@/lib/chat/hours";
import { CLOSED_WORDS, MESSAGE_MAX } from "@/lib/chat/shared";
import { CONTACT } from "@/lib/marketing/offer";
import { pausedLine } from "@/lib/chat/standing-words";
import { daysBetween } from "@/lib/dates/calendar-days";
import { MATCHING_WORDS } from "@/lib/portal/placement-pending";

const nameOf = (id: string) => (id === "me" ? "You" : (personOf(id)?.name ?? id));
export const gist = (m: Msg) =>
  m.question ? `Question: ${m.question.skill}` : m.photo ? "Photo" : (m.text ?? "");

/** The tutor's own picture, in place of a first letter: a graduation cap, the same in the list, over the
 *  chat and beside every message, so a tutor is never taken for a student (founder, 2026-12-28). */
const Cap = () => (
  <svg className={styles.cap} viewBox="0 0 24 24">
    <path d="M12 4.500L1.800 9.400 12 14.300l10.200-4.900z" />
    <path d="M6 12.900v3.700c0 1.500 2.700 2.900 6 2.900s6-1.400 6-2.900v-3.700l-6 2.900z" />
    <path data-line d="M21.200 10v5.600" />
  </svg>
);
/** A chat a refund has closed: the one line that says who to write to. `matching`: they are on Private now, and
 *  have no tutor of their own yet, so it says what Homework says of that. */
export const ClosedLine = ({ matching = false }: { matching?: boolean }) =>
  matching ? (
    MATCHING_WORDS
  ) : (
    <>
      {CLOSED_WORDS} <a href={`mailto:${CONTACT.support}`}>{CONTACT.support}</a>
    </>
  );
/** The word beside a tutor's name. */
export const TutorTag = () => <em className={styles.tag}>Tutor</em>;

export function Face({ who, size = 28 }: { who: string; size?: number }) {
  const p = personOf(who);
  if (p?.role === "tutor")
    return (
      <span
        className={styles.face}
        data-tutor
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <Cap />
      </span>
    );
  return (
    <span
      className={styles.face}
      style={{
        width: size,
        height: size,
        // a shade deeper than the tint itself, so the white letter reads on every one of them
        background: `color-mix(in srgb, ${p?.tint ?? "#8e8e93"} 78%, #000)`,
        fontSize: size * 0.42,
      }}
      aria-hidden="true"
    >
      {p?.role === "assistant" ? "K" : (p?.name[0] ?? "?")}
    </span>
  );
}

const stamp = (at: number) => {
  const d = new Date(at);
  // calendar days, not 24-hour steps: a day the clocks change is 23 or 25 hours long
  const days = daysBetween(d, new Date());
  const day =
    days === 0
      ? "Today"
      : days === 1
        ? "Yesterday"
        : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  return `${day} ${timeOfDay(d.getHours() * 60 + d.getMinutes())}`;
};

/** The tutor's presence, as a word on a colored pill: green Online, red Offline, and yellow After
 *  hours (9 PM to 9 AM Central), when the assistant answers. */
const HERE: Record<Presence, string> = {
  online: "Online",
  offline: "Offline",
  after: "After hours",
};
export function Here({ presence, dot = false }: { presence: Presence; dot?: boolean }) {
  return dot ? (
    <i className={styles.dot} data-here={presence} aria-label={HERE[presence]} />
  ) : (
    <span className={styles.here} data-here={presence}>
      <i />
      {HERE[presence]}
    </span>
  );
}

/** Shift+Enter is a new line on a computer. A phone's own keyboard may say Shift is held when it is only about to
 *  write a capital, and its Enter says Send. */
const newLine = (e: { shiftKey: boolean }) =>
  e.shiftKey && !window.matchMedia?.("(hover: none) and (pointer: coarse)").matches;

/** A photo the student chose from their own device, shown as it is. One that can't be drawn says what it is, so no
 *  message stands empty. */
function Photo({ src, onLoad }: { src: string; onLoad: () => void }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (broken === src) return <span className={styles.words}>Photo</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" onLoad={onLoad} onError={() => setBroken(src)} />;
}

/** When the tutor is back, on the reader's own clock, as the times of the messages are. */
const backAt = () => {
  const d = tutorBack();
  return timeOfDay(d.getHours() * 60 + d.getMinutes());
};

export default function ChatThread({
  thread,
  presence: theirs,
  paused,
  tutorReviews = true,
  live,
  ready,
  peer,
  matching = false,
  twoTutors = false,
  note = null,
}: {
  thread: Thread;
  /** Connected: until then what is written waits in the box. */
  ready: boolean;
  /** Who the other person in a private chat is. */
  peer: "Classmate" | "Student";
  /** A Private student: with their chat closed, a tutor of their own is being found. */
  matching?: boolean;
  /** A class, and a Private tutor of their own beside it. */
  twoTutors?: boolean;
  /** Said under the heading: the tutor portal's word on a paused student. */
  note?: ReactNode;
  /** Real messages: a private chat says so while its messages are being fetched. */
  live: boolean;
  presence: Presence;
  /** The check has paused this student's chats with other students until the tutor has looked. The
   *  tutor's own chat stays open. */
  paused: boolean;
  /** Whether a tutor is there to look; with none, Karman's team does. */
  tutorReviews?: boolean;
}) {
  /** Paused here: nothing is written, and no message reacted to. */
  const shut = paused && thread.kind !== "tutor";
  const presence = thread.presence ?? theirs;
  const afterHours = presence === "after";
  const flow = useRef<HTMLDivElement>(null);
  const last = thread.msgs.at(-1);
  const [picked, setPicked] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [draft, write] = useState(() => drafts.get(thread.id) ?? "");
  const setDraft = (words: string) => {
    drafts.set(thread.id, words);
    write(words);
    if (!words.trim()) unsent.done(thread.id);
  };
  // what didn't send before the page was loaded again is back in the box, once the chat is in and can be written in
  const open = live && ready && !!thread.loaded && !thread.closed && !shut;
  useEffect(() => {
    if (!open || drafts.get(thread.id)) return;
    const words = unsent.back(thread);
    if (words) setDraft(words);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, thread.id]);
  // the box grows with its words (to five lines: chat.module.css), here where the browser can't do it itself
  const field = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const box = field.current;
    if (!box || window.CSS?.supports?.("field-sizing", "content")) return;
    box.style.height = "auto";
    box.style.height = `${box.scrollHeight}px`;
  }, [draft]);
  const [more, setMore] = useState(false);
  const [bringing, setBringing] = useState(false);
  /** A question chosen to send, waiting for a few words to go with it. */
  const [held, setHeld] = useState<Shared | null>(null);
  const [viewing, setViewing] = useState<Shared | null>(null);
  /** The photo opened to the whole screen, and its message, which has the focus again after it. */
  const [photo, setPhoto] = useState<{ src: string; of: HTMLElement } | null>(null);
  const group = thread.kind === "class" || thread.kind === "news";
  // the tutor's own chat shows who is speaking too: the tutor, or after hours the assistant
  const faced = group || thread.kind === "tutor";
  const lastMine = [...thread.msgs].reverse().find((m) => m.from === "me");
  const quoted = thread.msgs.find((m) => m.id === replyTo);

  // the newest message is kept in view; one who has scrolled up to read is left there, and reads on to the first
  const { reading, onScroll, onPhoto } = useChatScroll(flow, {
    id: thread.id,
    first: thread.msgs[0]?.id,
    more: !!thread.more,
    last: last?.id,
    sending: last?.from === "me" && last.state === "sending",
    stir: [
      thread.typing,
      lastMine?.state,
      thread.loaded,
      thread.msgs.length,
      thread.msgs.filter((m) => Object.keys(m.reactions).length > 0).length,
    ].join(" "),
  });
  const keys = useChatKeys(flow, {
    ids: thread.msgs.map((m) => m.id),
    picked,
    more,
    onClose: () => setPicked(null),
  });
  /** What a reaction just did, for one who can't see it. */
  const [heard, setHeard] = useState("");
  // what was unread is read once the chat is open
  useEffect(() => {
    if (thread.unread) chat.read(thread.id);
  }, [thread.id, thread.unread]);
  useEffect(() => chat.opened(thread.id), [thread.id, ready]);

  const send = (body: { text?: string }) => {
    if (!ready) return;
    chat.send(thread.id, { ...body, question: held ?? undefined, replyTo: replyTo ?? undefined });
    setDraft("");
    setReplyTo(null);
    setHeld(null);
  };

  return (
    <section className={styles.thread} aria-label={thread.name} tabIndex={-1}>
      <header>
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
            aria-hidden="true"
          >
            {classFaces().map((who) => (
              <Face key={who} who={who} size={24} />
            ))}
          </span>
        ) : (
          <Face who={thread.with ?? "tutor"} size={36} />
        )}
        <p>
          <b>
            {thread.name}
            {thread.kind === "tutor" && <TutorTag />}
          </b>
          <span>
            {thread.kind === "news"
              ? thread.canPost
                ? "You post, your class reads"
                : "Only your tutor posts"
              : thread.kind === "class"
                ? "Class and tutor"
                : thread.kind === "tutor"
                  ? twoTutors
                    ? `Your ${thread.id === "private-tutor" ? "Private" : "class"} tutor`
                    : "Your tutor"
                  : peer}
          </span>
        </p>
        {thread.kind === "tutor" && !thread.closed && <Here presence={presence} />}
      </header>
      {note}

      <div
        className={styles.flow}
        ref={flow}
        role="group"
        aria-label="Messages"
        onScroll={onScroll}
        onClick={() => setPicked(null)}
        onKeyDown={keys.onKeyDown}
      >
        {reading && (
          <p className={styles.note} role="status">
            Loading
          </p>
        )}
        {/* a parent can read this one chat, and the student is told so, at its very top */}
        {thread.kind === "tutor" &&
          thread.parentReads !== false &&
          !thread.closed &&
          !thread.more &&
          (!live || thread.loaded) && (
            <p className={styles.note}>Your parent can read this chat.</p>
          )}
        {live && !thread.loaded && (
          <p className={styles.note} role="status">
            {thread.notLoaded ? "Didn't load" : "Loading"}
          </p>
        )}
        {thread.msgs.map((m, i) => {
          const before = thread.msgs[i - 1];
          const mine = m.from === "me";
          const person = personOf(m.from);
          const first = !before || before.from !== m.from || m.at - before.at > 45 * 60_000;
          const reply = m.replyTo && thread.msgs.find((x) => x.id === m.replyTo);
          const tallies = Object.values(m.reactions);
          return (
            <div key={m.id} className={styles.line} data-mine={mine || undefined}>
              {(!before || m.at - before.at > 45 * 60_000) && (
                <p className={styles.stamp}>{stamp(m.at)}</p>
              )}
              {first && !mine && (group || person?.role === "assistant") && (
                <p className={styles.who}>
                  {person?.name}
                  {person?.role === "tutor" && <TutorTag />}
                  {person?.role === "assistant" && <em>Automated, not a person</em>}
                </p>
              )}
              {reply && (
                <p className={styles.quote}>
                  {nameOf(reply.from)}: {gist(reply)}
                </p>
              )}
              <div className={styles.row} data-msg>
                {!mine &&
                  faced &&
                  (first ? <Face who={m.from} /> : <span className={styles.gap} />)}
                <button
                  type="button"
                  className={styles.bubble}
                  data-state={m.state}
                  aria-label={`${nameOf(m.from)}: ${gist(m)}${m.state === "blocked" ? ", Not sent" : ""}`}
                  aria-expanded={shut ? undefined : picked === m.id}
                  tabIndex={keys.stop === m.id ? 0 : -1}
                  onFocus={() => keys.stand(m.id)}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMore(false);
                    setHeard("");
                    if (shut && m.photo) setPhoto({ src: m.photo, of: e.currentTarget });
                    setPicked(picked === m.id ? null : m.id);
                  }}
                >
                  {m.question && (
                    <span
                      className={styles.opens}
                      role="button"
                      tabIndex={keys.stop === m.id ? 0 : -1}
                      aria-label={`Open the question: ${m.question.skill}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setViewing(m.question ?? null);
                      }}
                      onKeyDown={(e) => e.key === "Enter" && setViewing(m.question ?? null)}
                    >
                      <Card q={m.question} />
                    </span>
                  )}
                  {m.photo && <Photo src={m.photo} onLoad={onPhoto} />}
                  {m.text && <span className={styles.words}>{m.text}</span>}
                  {tallies.length > 0 && (
                    <span className={styles.tally} ref={stirEmoji}>
                      {[...new Set(tallies)].map((how) => (
                        <EmojiArt key={how} kind={how} size={16} />
                      ))}
                      {tallies.length > 1 && tallies.length}
                    </span>
                  )}
                </button>
                {picked === m.id && !shut && (
                  <div
                    className={styles.picker}
                    data-picker
                    data-all={more || undefined}
                    data-photo={m.photo ? "" : undefined}
                    role="group"
                    aria-label="React or reply"
                    ref={stirEmoji}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {(more ? EMOJI : FIRST).map((how) => (
                      <button
                        key={how}
                        type="button"
                        aria-label={said(how)}
                        aria-pressed={m.reactions.me === how}
                        onPointerEnter={(e) => stirEmoji(e.currentTarget)}
                        onClick={(e) => {
                          chat.react(thread.id, m.id, how);
                          setHeard(`${said(how)} ${m.reactions.me === how ? "removed" : "added"}`);
                          keys.back(e.currentTarget);
                          setPicked(null);
                          setMore(false);
                        }}
                      >
                        <EmojiArt kind={how} />
                      </button>
                    ))}
                    {/* the rest of the twenty */}
                    {!more && (
                      <button
                        type="button"
                        aria-label="More reactions"
                        onClick={() => setMore(true)}
                      >
                        <svg viewBox="0 0 24 24" width="18" height="18">
                          <path d="M12 6v12M6 12h12" />
                        </svg>
                      </button>
                    )}
                    {m.photo && (
                      <button
                        type="button"
                        className={styles.replyTo}
                        onClick={(e) => {
                          const of = e.currentTarget
                            .closest("[data-msg]")!
                            .querySelector("button")!;
                          setPhoto({ src: m.photo!, of });
                          setPicked(null);
                        }}
                      >
                        Open
                      </button>
                    )}
                    {thread.kind !== "news" && (
                      <button
                        type="button"
                        className={styles.replyTo}
                        onClick={(e) => {
                          e.stopPropagation();
                          setReplyTo(m.id);
                          setPicked(null);
                          field.current?.focus();
                        }}
                      >
                        Reply
                      </button>
                    )}
                  </div>
                )}
              </div>
              {/* why it was not sent. Vulgar or sexual words get no explanation at all. */}
              {mine && m.state === "blocked" && (
                <p className={styles.stopped}>
                  {m.note ??
                    (m.why === "contact"
                      ? "Not sent. Contact details and social accounts can't be shared here."
                      : m.why === "answers"
                        ? "Not sent. Chat is for working questions out, not for passing answers."
                        : "Not sent.")}
                  {m.again && ready && !shut && !thread.closed && (
                    <button type="button" onClick={() => chat.again(thread.id, m.id)}>
                      Send again
                    </button>
                  )}
                </p>
              )}
              {mine && m === lastMine && m.state !== "blocked" && (
                <p className={styles.receipt}>
                  {m.state === "sending"
                    ? "Sending"
                    : m.state === "read" && !group
                      ? "Read"
                      : "Delivered"}
                </p>
              )}
            </div>
          );
        })}
        {thread.typing && (
          <div className={styles.line}>
            {group && <p className={styles.who}>{nameOf(thread.typing)}</p>}
            <div className={styles.row}>
              {faced && <Face who={thread.typing} />}
              <span
                className={styles.bubble}
                data-typing
                aria-label={`${nameOf(thread.typing)} is writing`}
              >
                <i />
                <i />
                <i />
              </span>
            </div>
          </div>
        )}
      </div>

      {thread.closed ? (
        <p className={styles.closed}>
          <ClosedLine matching={matching} />
        </p>
      ) : thread.kind === "news" && !thread.canPost ? (
        <p className={styles.closed}>Only your tutor can post here</p>
      ) : shut ? (
        <p className={styles.closed}>{pausedLine(tutorReviews)}</p>
      ) : (
        <footer>
          {thread.kind === "tutor" && afterHours && (
            <p className={styles.hours}>
              Your tutor is back at {backAt()}. The assistant answers until then.
            </p>
          )}
          {quoted && (
            <p className={styles.replying}>
              <span>
                Replying to {nameOf(quoted.from)}: {gist(quoted)}
              </span>
              <button type="button" aria-label="Stop replying" onClick={() => setReplyTo(null)}>
                <svg viewBox="0 0 24 24" width="16" height="16">
                  <path d="M7 7l10 10M17 7L7 17" />
                </svg>
              </button>
            </p>
          )}
          {/* a question chosen to send: it waits here while the student writes a few words to go
              with it, and can be taken off again */}
          {held && (
            <p className={styles.holding}>
              <Card q={held} />
              <button
                type="button"
                aria-label="Take the question off"
                onClick={() => setHeld(null)}
              >
                <svg viewBox="0 0 24 24" width="16" height="16">
                  <path d="M7 7l10 10M17 7L7 17" />
                </svg>
              </button>
            </p>
          )}
          <FullWords words={draft} max={MESSAGE_MAX} />
          <form
            className={styles.write}
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim() || held) send({ text: draft.trim() || undefined });
            }}
          >
            <label className={styles.tool} aria-label="Send a photo">
              <svg viewBox="0 0 24 24" width="22" height="22">
                <rect x="3.500" y="6" width="17" height="13" rx="3" />
                <circle cx="12" cy="12.500" r="3.200" />
                <path d="M8.500 6l1.200-2h4.600l1.200 2" />
              </svg>
              <input
                type="file"
                accept="image/*"
                disabled={!ready}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    chat.sendPhoto(thread.id, file);
                  }
                  e.target.value = "";
                }}
              />
            </label>
            {/* a student's own saved questions: a tutor has none to bring */}
            {peer === "Classmate" && (
              <button
                type="button"
                className={styles.tool}
                aria-label="Bring a question"
                aria-expanded={bringing}
                onClick={() => setBringing(!bringing)}
              >
                <svg viewBox="0 0 24 24" width="22" height="22">
                  <path d="M7 4h10v16l-5-3.500L7 20z" />
                </svg>
              </button>
            )}
            <textarea
              ref={field}
              className={styles.field}
              rows={1}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                chat.typing(thread.id);
              }}
              // Enter sends: words, or a question on its own
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.nativeEvent.isComposing || newLine(e)) return;
                e.preventDefault();
                if (draft.trim() || held) send({ text: draft.trim() || undefined });
              }}
              placeholder={held ? "Say what you need help with" : "Message"}
              aria-label="Message"
              maxLength={MESSAGE_MAX}
              enterKeyHint="send"
            />
            <button
              type="submit"
              className={styles.send}
              aria-label="Send"
              disabled={!ready || (!draft.trim() && !held)}
            >
              <svg viewBox="0 0 24 24" width="20" height="20">
                <path d="M12 19V5.500M6 11l6-6 6 6" />
              </svg>
            </button>
          </form>
        </footer>
      )}
      {bringing && (
        <QuestionPicker
          onPick={(q) => {
            setHeld(q);
            setBringing(false);
          }}
          onLeave={() => setBringing(false)}
        />
      )}
      {photo && (
        <PhotoView
          src={photo.src}
          onLeave={() => {
            photo.of.focus({ preventScroll: true });
            setPhoto(null);
          }}
        />
      )}
      {viewing && <QuestionView q={viewing} onLeave={() => setViewing(null)} />}
      <span className="sr-only" aria-live="polite">
        {heard}
      </span>
    </section>
  );
}
