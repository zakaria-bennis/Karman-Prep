"use client";

// After a Private session: the status to the parents, sent in one press.
//   The words     drafted in the founder's format (src/lib/tutor-portal/status.ts), edited freely; kept
//                 as they are typed, so a refresh or another device shows the same words
//   Homework      chosen from the session and the last 7 days, ticked. What is ticked is set as the
//                 status goes out, so the parents are never told of homework that was not
//   Where         their portal always; Messages and email when the parents have them
// Under it, the session's transcript when there is one (StatusNotes.tsx).
// "They didn't come" closes a session with no status at all.
import { useCallback, useEffect, useRef, useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import { SKILLS72 } from "@/lib/skills/ids72";
import {
  addHomework,
  homeworkIn,
  homeworkOf,
  mailtoLink,
  MOST_HOMEWORK,
  noLength,
  NONE_NAMED,
  withHomework,
} from "@/lib/tutor-portal/status";
import type { StatusDraft } from "@/lib/tutor-portal/status-server";
import { setWords } from "@/lib/tutor-portal/give-words";
import { Empty, Full } from "./Bits";
import { markDone } from "./doneToday";
import { askDraft } from "./askStatus";
import { actionKeepStatus, actionSendMissed, actionSendStatus } from "./status-actions";
import { FamilyTime, Unnamed } from "./CodeStatusParts";
import { land } from "./keptFocus";
import { NoTranscript } from "./NoTranscript";
import { StatusNotes, type Rewritten } from "./StatusNotes";
import { dayIn, useTutor } from "./tutorData";
import st from "./statuses.module.css";
import s from "./student.module.css";
import { glide } from "@/lib/painting/motion";

type Channel = "portal" | "chat" | "email" | "linked";
const WHERE: Record<Channel, string> = {
  portal: "Their portal",
  chat: "Messages",
  email: "Email from Karman",
  linked: "Email from me",
};
const SECTION = new Map(SKILLS72.map((k) => [k.name, k.section as string]));
const ID_OF = new Map(SKILLS72.map((k) => [k.name, k.id]));
/** The answer never came back: the status may have gone. */
const UNSURE =
  "We couldn't tell if it was sent. Check the connection and press Send again today: the parents get it only once.";
const UNSURE_ONE =
  "We couldn't tell if that email went. Check the connection and press it again today: they get it only once.";
const EARLIER = "Your earlier press had gone out. These are the words the parents have.";
const EARLIER_UNSURE =
  "The email had gone out from an earlier press, maybe in other words. The portal has these words.";
const ELSEWHERE = "It had gone out already. These are the words the parents have.";
/** Other words than the ones this page sent: these stay on the screen. */
const NOT_THESE =
  "It went out already, from another window. Your words here were not sent. They are below, to copy.";
const NO_PARENT = "No parent is connected yet. They will see it in their portal when they connect.";
/** Skills offered as homework before "Show more". */
const SHOW = 3;
/** What is kept of it: the words, and what is ticked beside them. */
const asKept = (text: string, picks: readonly string[]) => JSON.stringify([text, picks]);
/** Edits on their way to being kept, by session: a draft opened again is read after them. */
const onTheirWay = new Map<string, Promise<void>>();

export default function StatusPage({
  bookingId,
  reviewed,
  onDone,
  onSent,
  title,
  next,
  unwritten,
}: {
  bookingId: string;
  reviewed: number;
  onDone: () => void;
  /** Told once it has gone out, so Chat's lists move it to Sent. */
  onSent?: () => void;
  /** The student's name, heading the status beside Chat's list. */
  title?: string;
  /** Whose status is next, for the button once this one has gone. */
  next?: string | null;
  /** Nothing is written yet, so opening it writes it. */
  unwritten?: boolean;
}) {
  const { readOnly } = useTutor();
  const [draft, setDraft] = useState<StatusDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  // the email's subject is always the portal's own ("Maya Status (12/18)"): not edited (founder,
  // 2026-12-20)
  const subject = draft?.subject ?? "";
  const [ticked, setTicked] = useState<readonly string[]>([]);
  const [all, setAll] = useState(false);
  /** The first skill "Show more" brought: the button goes as it is pressed. */
  const brought = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (all) land(brought.current);
  }, [all]);
  const [via, setVia] = useState<ReadonlySet<Channel>>(new Set(["portal"]));
  const [busy, setBusy] = useState(false);
  /** Its session was canceled or not held: there is nothing to send. */
  const [off, setOff] = useState(false);
  const [ways, setWays] = useState(false);
  /** What became of the homework that went with it. */
  const [set, setSet] = useState<string | null>(null);
  const [sent, setSent] = useState<Channel[] | null>(null);
  /** What the tutor wrote here that did not go: other words had gone first. */
  const [unsent, setUnsent] = useState<string | null>(null);
  /** The parents' addresses the email did not reach. */
  const [missed, setMissed] = useState<string[]>([]);
  /** Which emails went could not be read. */
  const [unsure, setUnsure] = useState(false);
  /** Sent from here just now: the word of it stands over a long status, so it is brought into sight. */
  const [told, setTold] = useState(false);
  const word = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!told) return;
    word.current?.scrollIntoView?.({ block: "center", behavior: glide() });
    // Send is gone: the word of it is read out
    land(word.current?.querySelector("h2"));
  }, [told]);
  const [said, setSaid] = useState<{ tone: "done" | "problem"; text: string } | null>(null);
  const problem = (words: string) => setSaid({ tone: "problem", text: words });
  /** Why the last edit was not kept; gone once one is. */
  const [unkept, setUnkept] = useState<string | null>(null);

  // the words as last loaded or kept: an edit differing from them is kept after a pause
  const keptWords = useRef("");

  /** The newest read. An answer to an earlier one never lands over what the tutor has changed. */
  const newest = useRef(0);

  /** The words on the screen now, and whether they have been sent. */
  const words = useRef("");
  words.current = text;
  const gone = useRef(false);
  /** Words on their way out: nothing takes their place meanwhile. */
  const going = useRef(false);

  /** `fresh`: written again. `keep`: only the transcript is new, and the words here stay. The page stays in use meanwhile, so what the tutor types or sends before the
   *  answer comes is never taken from them, and a write that fails leaves the page as it was. */
  const load = useCallback(
    (how?: "fresh" | "keep"): Promise<Rewritten> => {
      const fresh = how === "fresh";
      const mine = ++newest.current;
      const before = words.current;
      const failed = (why: string): Rewritten => {
        if (mine === newest.current && !how) setError(why);
        return "failed";
      };
      if (!how) setError(null);
      const ask = () => askDraft({ bookingId, reviewed, fresh });
      const kept = onTheirWay.get(bookingId);
      return (kept ? kept.then(ask) : ask())
        .then((r): Rewritten => {
          if (mine !== newest.current || gone.current || going.current) return "kept";
          if (!r.ok) return failed(r.error);
          const d = r.value;
          const ticks = d.picks.map((p) => p.skill);
          keptWords.current = asKept(d.text, homeworkIn(d.text) ?? ticks);
          if (how === "keep" || (fresh && words.current !== before)) {
            setDraft({ ...d, edited: true });
            return "kept";
          }
          if (d.alreadySent)
            setUnsent(before.trim() && before.trim() !== d.text.trim() ? before : null);
          setDraft(d);
          setText(d.text);
          setTicked(ticks);
          if (d.changed) setSaid({ tone: "problem", text: `${d.changed} Check your words.` });
          if (d.alreadySent) setSent(d.sentTo ?? ["portal"]);
          setMissed(d.missed ?? []);
          setUnsure(d.missed === null);
          if (fresh)
            return d.edited
              ? "kept"
              : d.notes && !(d.polished && d.fromTranscript)
                ? "failed"
                : "written";
          setVia(
            new Set<Channel>([
              "portal",
              ...(d.can.chat ? (["chat"] as const) : []),
              ...(d.can.linked ? (["linked"] as const) : d.can.email ? (["email"] as const) : []),
            ])
          );
          return "written";
        })
        .catch(() => failed("Check the connection and try again."));
    },
    [bookingId, reviewed]
  );
  useEffect(() => void load(), [load]);

  // what its homework sentence says is what is set, whoever wrote it
  const {
    skills: picks,
    due: dueOn,
    none,
    stop,
  } = homeworkOf(text, ticked, draft?.due ?? "", new Date().toLocaleDateString("en-CA"));

  /** Ticked, and the words have no sentence of it: said once they are to go. */
  const unnamed = picks.length > 0 && homeworkIn(text) === null;
  const [pressed, setPressed] = useState(false);

  /** Keeps an edit still waiting for its second. */
  const waiting = useRef<(() => void) | null>(null);
  // leaving the page keeps it at once
  useEffect(() => () => void (!gone.current && waiting.current?.()), []);
  // keep the tutor's edits a second after they stop typing
  useEffect(() => {
    waiting.current = null;
    const words = asKept(text, picks);
    if (!draft || sent || readOnly || words === keptWords.current) return;
    const keep = () => {
      waiting.current = null;
      const going = actionKeepStatus({
        ...{ bookingId, subject, text, picks: [...picks] },
        next: draft.next,
      }).then(
        (r) => {
          if (r.ok) keptWords.current = words;
          setUnkept(r.ok ? null : r.error);
        },
        () => setUnkept("Your edits weren't kept. Check the connection.")
      );
      onTheirWay.set(bookingId, going);
      void going.finally(() => onTheirWay.get(bookingId) === going && onTheirWay.delete(bookingId));
    };
    waiting.current = keep;
    const id = window.setTimeout(keep, 1000);
    return () => window.clearTimeout(id);
    // the homework is in the words, or ticked
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject, text, ticked, draft, sent, readOnly, bookingId]);

  if (error)
    return (
      <section className={`${glass} ${s.panel}`}>
        <Empty title="The status didn't open" line={error}>
          <button type="button" className={kit.go} onClick={() => void load()}>
            Try again
          </button>
        </Empty>
      </section>
    );
  if (!draft)
    return (
      <section className={`${glass} ${s.panel} ${st.words}`} aria-busy="true">
        <p className={`${s.quiet} ${st.soon}`} role="status">
          {unwritten ? "Writing the status. This can take a minute." : "Opening the status."}
        </p>
      </section>
    );

  const known = [...draft.picks, ...draft.others];
  const offered = [
    ...known,
    ...picks
      .filter((skill) => !known.some((p) => p.skill === skill))
      .map((skill) => ({ skill, why: "Named in the status" })),
  ];
  const shown = all ? offered : offered.filter((p, i) => i < SHOW || picks.includes(p.skill));
  const firstMore = offered.find((p, i) => i >= SHOW && !picks.includes(p.skill))?.skill;
  const channels = (Object.keys(WHERE) as Channel[]).filter(
    (c) => c === "portal" || !!draft.can[c]
  );

  /** No parent is connected, and it reached none before. */
  const nobody = !draft.can.chat && !(sent && sent.some((c) => c !== "portal"));

  /** The session's day, by the tutor's clock: a student has one status a session. */
  const day = new Date(draft.start).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  const flip = (skill: string) => {
    const now = picks.includes(skill) ? picks.filter((p) => p !== skill) : [...picks, skill];
    setTicked(now);
    // the status's homework sentence always names what is ticked
    setText((was) => withHomework(was, draft.first, now, dueOn, draft.next, draft.zone));
  };
  const toggle = (c: Channel) =>
    setVia((was) => {
      const now = new Set(was);
      if (!now.delete(c)) {
        now.add(c);
        // one email, from one of the two
        if (c === "linked") now.delete("email");
        if (c === "email") now.delete("linked");
      }
      return now;
    });

  const send = async (to: Channel[]) => {
    if (stop) return problem(stop);
    if (unnamed) return setPressed(true);
    setBusy(true);
    setSaid(null);
    const skillIds = picks.map((p) => ID_OF.get(p)).filter((x): x is string => !!x);
    // one press, one answer: the homework is set with the status, or neither goes
    going.current = true;
    const r = await actionSendStatus({
      ...{ bookingId, subject, text, via: to, next: draft.next },
      ...(skillIds.length > 0 && { homework: { skillIds, dueOn } }),
    }).catch(() => null);
    going.current = false;
    setBusy(false);
    if (!r?.ok) {
      // the next session was another one: the page goes on with the one there is, and the next press sends
      if (r && "right" in r && r.right) {
        const { text, ...now } = r.right;
        setText(text);
        setDraft((was) => was && { ...was, ...now });
      }
      if (r && "over" in r && r.over) {
        // another page sent it: this one shows it so, in the words the parents have
        if (r.over === "sent") {
          // not read: Try again reads it, and the words here are still these
          gone.current = (await load()) !== "failed";
          setSent((was) => was ?? ["portal"]);
          setTold(true);
          setSaid({ tone: "done", text: ELSEWHERE });
          return onSent?.();
        }
        setOff(true);
      }
      return problem(r?.error ?? UNSURE);
    }
    const due = `Homework is set, due ${dayIn(`${dueOn}T12:00:00`)}.`;
    if (r.value.homework) setSet(setWords(draft.first, skillIds, r.value.homework, due));
    setSent(r.value.sent);
    // the words the parents have are read back
    if (r.value.earlier) {
      setSaid({ tone: "done", text: r.value.earlier === true ? EARLIER : EARLIER_UNSURE });
      gone.current = (await load()) !== "failed";
    } else gone.current = true;
    setMissed(r.value.missed);
    setTold(true);
    markDone({ id: `status ${bookingId}`, kind: "status" });
    onSent?.();
  };

  const sendAgain = async (email: string) => {
    setBusy(true);
    setSaid(null);
    const r = await actionSendMissed({ bookingId, email }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return problem(r?.error ?? UNSURE_ONE);
    setMissed((was) => was.filter((e) => e !== email));
    setSaid({ tone: "done", text: `Sent to ${email}.` });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${text}`);
      setSaid({ tone: "done", text: "Copied." });
    } catch {
      problem("Copying isn't allowed here. Select the words and copy them.");
    }
  };

  const onward = (
    <button type="button" className={kit.go} onClick={onDone}>
      {next ? `Next: ${next}` : "Done"}
    </button>
  );
  const tick = (
    <svg className={st.tick} viewBox="0 0 48 48" width="56" height="56" aria-hidden="true">
      <path d="M11 25l9 9 17-20" pathLength={1} />
    </svg>
  );

  return (
    <div className={st.stack}>
      {sent && (
        <section ref={word} className={`${glass} ${s.panel} ${st.gone}`} role="status">
          {missed.length === 0 && !unsure && !unsent && tick}
          <h2>
            {unsure || unsent
              ? "This status went out"
              : missed.length === 0
                ? nobody
                  ? `${draft.first}'s status is kept`
                  : `${draft.first}'s parents have it`
                : missed.length === 1
                  ? "One email didn't go"
                  : `${missed.length} emails didn't go`}
          </h2>
          <p>
            {nobody
              ? NO_PARENT
              : [
                  "In their portal",
                  sent.includes("chat") ? "in Messages" : null,
                  sent.includes("email") || sent.includes("linked")
                    ? missed.length > 0
                      ? "by email to the others"
                      : "by email"
                    : null,
                ]
                  .filter(Boolean)
                  .join(", ") + "."}
            {set && ` ${set}`}
          </p>
          {unsure && (
            <p>
              We couldn&apos;t check whether every parent&apos;s email went. Refresh to look again.
            </p>
          )}
          {missed.map((email) => (
            <div key={email} className={s.go}>
              <button
                type="button"
                className={kit.quiet}
                disabled={readOnly || busy}
                onClick={() => void sendAgain(email)}
              >
                Email {email} again
              </button>
            </div>
          ))}
          {said && (unsent || !nobody) && (
            <Say tone={unsent ? "problem" : said.tone}>
              {unsent && said.text === ELSEWHERE ? NOT_THESE : said.text}
            </Say>
          )}
          <div className={s.go}>{onward}</div>
        </section>
      )}
      <section className={`${glass} ${s.panel}`} aria-labelledby="status">
        <header>
          <h2 id="status">
            {title ?? `${draft.first}'s status`}, {day}
          </h2>
          <small>
            {sent
              ? "Sent"
              : draft.edited
                ? "Your edits are kept"
                : draft.fromTranscript && draft.polished
                  ? "Written from the transcript"
                  : `Written from ${draft.first}'s practice`}
          </small>
        </header>
        {!sent && !draft.edited && (draft.why || !draft.polished) && (
          <NoTranscript why={draft.why ?? "unwritten"} />
        )}
        {!sent && noLength(text) && (
          <p className={s.quiet}>
            This session was ended right after it began. Send this only if it was held, and write
            how long it lasted.
          </p>
        )}
        <FamilyTime zone={draft.familyZone} at={draft.start} />
        <textarea
          className={st.words}
          value={text}
          aria-label="Status"
          onChange={(e) => setText(e.target.value)}
          maxLength={3800}
          readOnly={readOnly || busy || !!sent}
        />
        {unsent && (
          <label className={st.to}>
            Your words here, not sent
            <textarea className={st.words} value={unsent} readOnly />
          </label>
        )}
        {!sent && <Full of={text} most={3800} />}
        {!sent && (
          <>
            {offered.length > 0 && (
              <div className={st.part}>
                <h3>Homework, due {dayIn(`${dueOn}T12:00:00`)}</h3>
                <ul className={st.homework}>
                  {shown.map((p) => {
                    const on = picks.includes(p.skill);
                    return (
                      <li key={p.skill}>
                        <button
                          ref={p.skill === firstMore ? brought : undefined}
                          type="button"
                          aria-pressed={on}
                          data-kind={SECTION.get(p.skill) === "Math" ? "math" : "rw"}
                          disabled={readOnly || busy || (!on && picks.length >= MOST_HOMEWORK)}
                          onClick={() => flip(p.skill)}
                        >
                          <i aria-hidden="true">
                            {on && (
                              <svg viewBox="0 0 24 24" width="18" height="18">
                                <path d="M5.500 12.500l4.500 4.500 8.500-10" />
                              </svg>
                            )}
                          </i>
                          <span>
                            <b>{p.skill}</b>
                            <small>{p.why}</small>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {shown.length < offered.length && (
                  <button type="button" className={s.more} onClick={() => setAll(true)}>
                    Show {offered.length - shown.length} more
                  </button>
                )}
              </div>
            )}
            {channels.length > 1 && (
              <div className={st.part}>
                <h3>Goes to</h3>
                <div className={st.via} role="group" aria-label="Goes to">
                  {channels.map((c) =>
                    c === "portal" ? (
                      <span key={c}>{WHERE[c]}</span>
                    ) : (
                      <button
                        key={c}
                        type="button"
                        aria-pressed={via.has(c)}
                        disabled={readOnly || busy}
                        onClick={() => toggle(c)}
                      >
                        {WHERE[c]}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
            {nobody && <p className={s.quiet}>{NO_PARENT}</p>}
            {none && <p className={s.quiet}>{NONE_NAMED}</p>}
            {pressed && unnamed && (
              <Unnamed
                skills={picks}
                onAdd={() => setText(addHomework(text, draft.first, picks, dueOn))}
              />
            )}
            {unkept && <Say tone="problem">{unkept}</Say>}
            {said && <Say tone={said.tone}>{said.text}</Say>}
            {!off && (
              <div className={s.go}>
                <button
                  type="button"
                  className={kit.go}
                  disabled={readOnly || busy}
                  onClick={() => void send([...via])}
                >
                  {picks.length > 0 ? "Send and set homework" : "Send"}
                </button>
                <button
                  type="button"
                  className={kit.quiet}
                  aria-expanded={ways}
                  onClick={() => setWays(!ways)}
                >
                  Other ways
                </button>
              </div>
            )}
            {ways && !off && (
              <div className={`${s.go} ${st.ways}`}>
                <button type="button" className={kit.quiet} onClick={() => void copy()}>
                  Copy it
                </button>
                {draft.to.length > 0 && (
                  <a className={kit.quiet} href={mailtoLink(draft.to, { subject, text })}>
                    Open in my email app
                  </a>
                )}
                <button
                  type="button"
                  className={kit.quiet}
                  disabled={readOnly || busy}
                  onClick={() => void send(["portal"])}
                >
                  Only put it in their portal
                </button>
              </div>
            )}
          </>
        )}
      </section>
      {!sent && (
        <StatusNotes
          draft={{ ...draft, edited: draft.edited || text !== draft.text }}
          readOnly={readOnly}
          onSaved={load}
        />
      )}
    </div>
  );
}
