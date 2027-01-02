"use client";

// Chat's Statuses: every finished Private session's status to the parents, the list beside the one
// open (founder, 2026-12-20: option B, side by side, under the Chat tab).
//   To review  written (from Zoom's transcript, or on first open) and not sent, the most urgent first
//   Waiting    Zoom's transcript is on its way; the draft writes itself when it comes
//   Sent       the last two weeks
// On a desktop the first to review opens beside the list. On a phone the list fills the page and a
// status opens on its own, with the way back in Chat's heading (TutorChat.tsx).
import { LoadingLogo } from "@/components/shared/LoadingLogo";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pill } from "@/components/portal-kit/kit";
import { barely } from "@/lib/tutor-portal/status";
import type { StatusItem, StatusLists } from "@/lib/tutor-portal/status-list";
import { Chev, Empty } from "./Bits";
import type { Go } from "./go";
import { land } from "./keptFocus";
import { actionStatusList } from "./status-actions";
import StatusPage from "./StatusPage";
import { Face } from "./tutorData";
import st from "./statuses.module.css";
import kit from "@/components/portal-kit/kit.module.css";
import t from "./tutor.module.css";

const HOUR = 3_600_000;

/** "Tue, Dec 16 · 5 to 6 PM", in the tutor's own time; "Tue, Dec 16 · 5 PM" for one ended right after it began. */
export function sessionWhen(start: string, end: string): string {
  const a = new Date(start);
  const b = new Date(end);
  const day = a.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  const part = (d: Date) => (d.getHours() < 12 ? "AM" : "PM");
  const clock = (d: Date) =>
    d
      .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
      .replace(/:00|\s[AP]M/g, "");
  if (barely(start, end)) return `${day} · ${clock(a)} ${part(a)}`;
  const from = part(a) === part(b) ? clock(a) : `${clock(a)} ${part(a)}`;
  return `${day} · ${from} to ${clock(b)} ${part(b)}`;
}

function fromWords(i: StatusItem, list: "review" | "waiting" | "sent"): string {
  if (list === "sent") return "Sent";
  if (list === "waiting") return "Waiting for Zoom's transcript";
  if (i.draft === "tutor") return "Your edits are kept";
  if (i.draft === "auto") return i.fromTranscript ? "Written from the transcript" : "Draft ready";
  return "Not written yet";
}

function Row({
  i,
  list,
  chosen,
  onPick,
}: {
  i: StatusItem;
  list: "review" | "waiting" | "sent";
  chosen: boolean;
  onPick: () => void;
}) {
  const left = i.left;
  return (
    <li>
      <button
        type="button"
        className={`${t.row} ${chosen ? st.chosen : ""}`}
        aria-current={chosen || undefined}
        onClick={onPick}
      >
        <Face name={i.who} />
        <span className={t.rowText}>
          <b>{i.who}</b>
          <span>
            {sessionWhen(i.start, i.end)} · {fromWords(i, list)}
          </span>
        </span>
        <span className={t.rowEnd}>
          {list === "review" && left !== null && (
            <Pill tone={left < 0 ? "bad" : left < 6 * HOUR ? "warn" : "calm"}>
              {left < 0 ? "Late" : `${Math.max(1, Math.round(left / HOUR))}h left`}
            </Pill>
          )}
          <Chev />
        </span>
      </button>
    </li>
  );
}

export default function Statuses({
  open,
  reviewed,
  wide,
  onGo,
}: {
  /** The session (bookings.id) whose status is open, from the address. */
  open: string | null;
  /** Missed questions gone through in the session just ended (SessionMode's End session). */
  reviewed: number;
  /** A desktop: the list and the open status side by side. */
  wide: boolean;
  onGo: Go;
}) {
  const [lists, setLists] = useState<StatusLists | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [justSent, setJustSent] = useState<string | null>(null);

  const load = useCallback(() => {
    actionStatusList().then(
      (r) => {
        if (r.ok) {
          setLists(r.value);
          setError(null);
        } else setError(r.error);
      },
      () => setError("Check the connection and try again.")
    );
  }, []);
  useEffect(load, [load]);

  // the keyboard goes to the status that was opened, which may still be writing itself
  const beside = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (open) land(beside.current);
  }, [open]);

  const pick = (id: string | null) => {
    setJustSent(null);
    // open already: the address stays as it is
    if (id === open) land(beside.current);
    onGo({ page: "chat", view: "statuses", status: id ?? undefined });
  };

  if (error && !lists)
    return (
      <section className={t.glass}>
        <Empty title="Your statuses didn't load" line={error}>
          <button type="button" className={kit.quiet} onClick={load}>
            Try again
          </button>
        </Empty>
      </section>
    );

  const all = lists ? [...lists.review, ...lists.waiting, ...lists.sent] : [];
  // on a desktop the first to review (or with none, the last sent) is open until another is chosen;
  // one just sent stays, so its "Sent" and what comes next are seen
  const shown =
    open ?? (wide ? (justSent ?? lists?.review[0]?.id ?? lists?.sent[0]?.id ?? null) : null);

  /** Whose status is owed after the one open. */
  const after = lists?.review.find((r) => r.id !== shown);

  const chosen = all.find((i) => i.id === shown);
  const status = shown ? (
    <div
      ref={beside}
      className={st.opened}
      tabIndex={-1}
      role="group"
      aria-label={chosen ? `${chosen.who}'s status` : "Status"}
    >
      <StatusPage
        key={shown}
        bookingId={shown}
        reviewed={shown === open ? reviewed : 0}
        title={chosen?.who}
        unwritten={!!chosen && !chosen.sent && !chosen.draft}
        onSent={() => {
          setJustSent(shown);
          load();
        }}
        next={after?.who.split(" ")[0]}
        onDone={() => (after ? pick(after.id) : onGo({ page: "today" }))}
      />
    </div>
  ) : null;

  // a phone with a status open: the status alone (Chat's heading leads back)
  if (!wide && open) return <div className={st.side}>{status}</div>;

  const total = all.length;
  const section = (list: "review" | "waiting" | "sent", items: StatusItem[]) =>
    items.length > 0 && (
      <ul className={t.rows}>
        {items.map((i) => (
          <Row key={i.id} i={i} list={list} chosen={i.id === shown} onPick={() => pick(i.id)} />
        ))}
      </ul>
    );

  const list = !lists ? (
    <>
      <div className={t.skeleton} data-wait-fade style={{ height: 420 }} />
      <LoadingLogo />
    </>
  ) : (
    <section className={`${t.glass} ${st.list}`} aria-labelledby="statuses">
      {/* the first list there is names the panel: what is owed, or, with none owed, what went out */}
      <h2 id="statuses">
        {lists.review.length > 0 || total === 0
          ? "To review"
          : lists.waiting.length > 0
            ? "Waiting"
            : "Sent"}
      </h2>
      {total === 0 ? (
        <Empty
          title="No statuses yet"
          line="After each Private session, its status to the parents is written here for you to check and send."
        />
      ) : (
        <>
          {section("review", lists.review)}
          {lists.review.length > 0 && lists.waiting.length > 0 && <h3>Waiting</h3>}
          {section("waiting", lists.waiting)}
          {lists.waiting.length > 0 && (
            <p>The draft writes itself when Zoom sends the transcript. Open it to write one now.</p>
          )}
          {lists.review.length + lists.waiting.length > 0 && lists.sent.length > 0 && <h3>Sent</h3>}
          {section("sent", lists.sent)}
        </>
      )}
    </section>
  );

  return (
    <div className={st.side}>
      {list}
      {wide && status}
    </div>
  );
}
