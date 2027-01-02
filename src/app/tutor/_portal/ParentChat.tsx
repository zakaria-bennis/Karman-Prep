"use client";

// The parents in a tutor's Chat (founder, 2026-12-30): above the students, each marked with whose parent they
// are, and one parent's chat open beside the list. It looks as every chat there does (chat.module.css).
import { useCallback, useEffect, useRef, useState } from "react";
import chat from "@/app/dashboard/student/_portal/chat.module.css";
import { isTooLong, TooLong } from "@/app/dashboard/student/_portal/ChatFull";
import { drafts } from "@/app/dashboard/student/_portal/chatStore";
import { unsent } from "@/app/dashboard/student/_portal/chatUnsent";
import { useChatScroll } from "@/app/dashboard/student/_portal/useChatScroll";
import kit from "@/components/portal-kit/kit.module.css";
import { MISSES, type TutorFamily, type TutorParentLine } from "@/lib/tutor-parent/model";
import { familyKey } from "./go";
import { toNewRows } from "./keptFocus";
import { actionParentChat, actionSettleParent, actionWriteParent } from "./parent-actions";
import { Face, clock, dayAt, dayWord, useTutor } from "./tutorData";
import { useQuietRefresh } from "./useQuietRefresh";
import s from "./parentChat.module.css";

/** Listed before "Show all": more only when more are new or waiting. */
const SHOWN = 4;
/** How often an open chat looks for new words. */
const LOOK_MS = 20_000;
/** What one message can hold (lib/parent/messages-model.ts). */
const MOST = 4000;

export const parentOf = (f: TutorFamily) => `${f.student}\u2019s parent`;

export function ParentRows({
  families,
  open,
  onOpen,
}: {
  families: readonly TutorFamily[];
  open: string | null;
  onOpen: (key: string) => void;
}) {
  const [all, setAll] = useState(false);
  const rows = all
    ? families
    : families.filter(
        (f, i) => i < SHOWN || f.unread > 0 || f.waitingSince !== null || familyKey(f) === open
      );
  return (
    <>
      <h2 className={s.over}>Parents</h2>
      <ul>
        {rows.map((f) => (
          <li key={familyKey(f)}>
            <button
              type="button"
              className={chat.item}
              aria-current={open === familyKey(f) || undefined}
              onClick={() => onOpen(familyKey(f))}
            >
              <Face name={f.parent} size={40} />
              <span className={chat.words}>
                <b>{f.parent}</b>
                <span className={s.whose}>{parentOf(f)}</span>
                {f.last && <span>{`${f.lastMine ? "You: " : ""}${f.last}`}</span>}
              </span>
              <span className={chat.end}>
                {f.at && <small>{dayWord(f.at) === "Today" ? clock(f.at) : dayWord(f.at)}</small>}
                {f.unread > 0 && <i aria-label={`${f.unread} unread`}>{f.unread}</i>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {families.length > SHOWN && (all || rows.length < families.length) && (
        <button
          type="button"
          className={`${kit.quiet} ${s.more}`}
          aria-expanded={all}
          onClick={(e) => {
            if (!all) toNewRows(e);
            setAll(!all);
          }}
        >
          {all ? "Show fewer" : `Show all ${families.length}`}
        </button>
      )}
      <h2 className={s.over}>Students</h2>
    </>
  );
}

export const ParentsLost = () => (
  <p className={s.over}>The parents didn&rsquo;t load. Reload to try again.</p>
);

/** The address asked for a chat with someone else's student. */
export const NotYours = () => (
  <p className={s.over} role="status">
    This student isn&rsquo;t one of yours.
  </p>
);

export function ParentTalk({ family }: { family: TutorFamily }) {
  const { readOnly } = useTutor();
  const refresh = useQuietRefresh();
  const [lines, setLines] = useState<TutorParentLine[] | null>(null);
  const [waiting, setWaiting] = useState(false);
  // what is being written stays over another chat or a reload, as in every chat here
  const mine = `parent:${familyKey(family)}`;
  const [draft, write] = useState(() => drafts.get(mine) ?? "");
  const setDraft = (words: string) => {
    drafts.set(mine, words);
    write(words);
    unsent.keep();
  };
  const read = lines !== null;
  useEffect(() => {
    if (read) write((now) => now || (drafts.get(mine) ?? ""));
  }, [read, mine]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** Why the last press didn't go through: it stays while the chat is read again. */
  const [failed, setFailed] = useState<string | null>(null);
  const flow = useRef<HTMLDivElement>(null);
  const { parentId, studentId } = family;

  const look = useCallback(async () => {
    const r = await actionParentChat({ parentId, studentId }).catch(() => null);
    if (!r?.ok) return setProblem(r?.error ?? "This chat didn't load. Try again.");
    setProblem(null);
    setLines(r.value.lines);
    setWaiting(r.value.waiting !== null);
    // they are read now: the marks on Chat and in the list go with them
    if (r.value.lines.some((l) => l.from === "parent" && !l.readAt)) refresh();
  }, [parentId, studentId, refresh]);
  useEffect(() => {
    void look();
    const again = () => document.visibilityState === "visible" && void look();
    const every = setInterval(again, LOOK_MS);
    document.addEventListener("visibilitychange", again);
    return () => {
      clearInterval(every);
      document.removeEventListener("visibilitychange", again);
    };
  }, [look]);
  // at the newest message, also when the window changes; one who has scrolled up to read is left there
  const { onScroll } = useChatScroll(flow, {
    id: familyKey(family),
    first: lines?.[0]?.id,
    last: lines?.at(-1)?.id,
    sending: lines?.at(-1)?.from === "tutor",
    stir: "",
    more: false,
  });

  const press = async (go: () => Promise<{ ok: boolean; error?: string }>, then?: () => void) => {
    if (busy) return;
    setBusy(true);
    setFailed(null);
    const r = await go().catch(() => null);
    if (r?.ok) {
      then?.();
      await look();
      refresh();
    } else setFailed(r?.error ?? "That didn't send. Try again in a minute.");
    setBusy(false);
  };
  const send = () => {
    const body = draft.trim();
    if (body && !isTooLong(body, MOST))
      void press(
        () => actionWriteParent({ parentId, studentId, body }),
        // what was typed while it was on its way stays
        () => (drafts.get(mine) ?? "").trim() === body && setDraft("")
      );
  };

  return (
    <section className={chat.thread} aria-label={family.parent} tabIndex={-1}>
      <header>
        <Face name={family.parent} />
        <p>
          <b>{family.parent}</b>
          <span>{parentOf(family)}</span>
        </p>
        {waiting && !readOnly && (
          <button
            type="button"
            className={kit.quiet}
            disabled={busy}
            onClick={() => press(() => actionSettleParent({ parentId, studentId }))}
          >
            No reply needed
          </button>
        )}
      </header>
      <div className={chat.flow} ref={flow} onScroll={onScroll}>
        {lines === null && !problem && (
          <p className={chat.note} role="status">
            Loading
          </p>
        )}
        {lines?.length === 0 && <p className={chat.note}>No messages yet</p>}
        {lines?.map((l, i) => {
          const before = lines[i - 1];
          const mine = l.from === "tutor";
          return (
            <div key={l.id} className={chat.line} data-mine={mine || undefined}>
              {(!before || Date.parse(l.at) - Date.parse(before.at) > 45 * 60_000) && (
                <p className={chat.stamp}>{dayAt(l.at)}</p>
              )}
              <div className={chat.row} data-msg>
                <p className={`${chat.bubble} ${s.said}`}>
                  {l.kind === "miss_class" && (
                    <b>
                      {MISSES}
                      {l.sessionStartsAt && `, ${dayAt(l.sessionStartsAt)}`}
                    </b>
                  )}
                  <span className={chat.words}>{l.body}</span>
                </p>
              </div>
              {mine && i === lines.length - 1 && (
                <p className={chat.receipt}>{l.readAt ? "Read" : "Delivered"}</p>
              )}
            </div>
          );
        })}
      </div>
      {(failed ?? problem) && (
        <p className={chat.closed} role="alert">
          {failed ?? problem}
        </p>
      )}
      {!readOnly && (
        <footer>
          <TooLong words={draft} max={MOST} />
          <form
            className={chat.write}
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <textarea
              className={chat.field}
              rows={1}
              value={draft}
              placeholder="Message"
              aria-label="Message"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                // on a phone Enter is a new line
                if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
                e.preventDefault();
                send();
              }}
            />
            <button
              type="submit"
              className={chat.send}
              aria-label="Send"
              disabled={busy || !draft.trim() || isTooLong(draft, MOST)}
            >
              <svg viewBox="0 0 24 24" width="20" height="20">
                <path d="M12 19V5.500M6 11l6-6 6 6" />
              </svg>
            </button>
          </form>
        </footer>
      )}
    </section>
  );
}
