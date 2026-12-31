"use client";

// The status to a student's parents, for an outside tutor (the Tutor affiliate plan; founder,
// 2026-12-22: "we generate the status emails for you, based on the session, and you can edit it and send
// it to the parents in one click"). When the session was and the homework it sets, beside the email, already
// written: from Zoom's transcript of the session, once, when the tutor's Zoom is connected (own-status.ts).
// Only the transcript says what was taught (founder, 2026-12-30): with none the email comes from the student's
// own record (src/lib/tutor-portal/code-status.ts), leaves that out, and says here why. The tutor changes any
// word of it, and their changes are kept as they type. Send sets the homework in the portal and emails the
// parents; from then on it opens as the words that went out (SentStatus.tsx).
import { useEffect, useMemo, useRef, useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import { glass } from "@/components/portal-kit/kit";
import {
  draftCodeStatus,
  homeworkFor,
  LENGTHS,
  MOST_HOMEWORK,
  startOf,
  type SessionTime,
} from "@/lib/tutor-portal/code-status";
import { homeworkIn, mailtoLink, withHomework } from "@/lib/tutor-portal/status";
import { dueFor } from "@/lib/tutor-portal/tasks";
import { whyNone } from "@/lib/tutor-portal/no-transcript";
import type { OwnSent, StudentView } from "@/lib/tutor-portal/types";
import { SKILLS72 } from "@/lib/skills/ids72";
import { actionAssign } from "./actions";
import {
  actionKeepCodeDraft,
  actionKeepCodeStatus,
  actionSendCodeStatus,
} from "./code-status-actions";
import { askOwnStatus } from "./askStatus";
import { dayIn, useTutor } from "./tutorData";
import { NoTranscript } from "./NoTranscript";
import { SentStatus } from "./SentStatus";
import st from "./statuses.module.css";
import s from "./student.module.css";

const ID_OF = new Map(SKILLS72.map((k) => [k.name, k.id]));
/** Homework offered at once. */
const SHOW = 4;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Changes are kept this long after the last one. */
const KEEP_AFTER = 1000;
const two = (n: number) => String(n).padStart(2, "0");

/** The hour just taught: today, starting an hour ago on the hour. */
function justNow(now = new Date()): SessionTime {
  const at = new Date(now.getTime() - 60 * 60_000);
  return {
    day: `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`,
    time: `${two(at.getHours())}:00`,
    minutes: 60,
  };
}

/** A session on the Schedule, as this screen's own fields have it. */
function timeOf(held: { start: string; minutes: number }): SessionTime {
  const at = new Date(held.start);
  return {
    day: `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`,
    time: `${two(at.getHours())}:${two(at.getMinutes())}`,
    minutes: held.minutes,
  };
}

/** Choices as pills, any few of them. */
function Pills({
  name,
  of,
  on,
  most,
  off,
  flip,
}: {
  name: string;
  of: readonly string[];
  on: readonly string[];
  most: number;
  off: boolean;
  flip: (skill: string) => void;
}) {
  return (
    <div className={st.via} role="group" aria-label={name}>
      {of.map((skill) => (
        <button
          key={skill}
          type="button"
          aria-pressed={on.includes(skill)}
          disabled={off || (!on.includes(skill) && on.length >= most)}
          onClick={() => flip(skill)}
        >
          {skill}
        </button>
      ))}
    </div>
  );
}

const flipped = (all: readonly string[], skill: string) =>
  all.includes(skill) ? all.filter((x) => x !== skill) : [...all, skill];

export function CodeStatus({
  v,
  session: asked,
  onKept,
}: {
  v: StudentView;
  /** The session it is about (tutor_own_sessions.id); else the last one still without a status. */
  session?: string;
  onKept: () => void;
}) {
  const { name, readOnly } = useTutor();
  const [held] = useState(() =>
    asked ? v.code?.held.find((h) => h.id === asked) : v.code?.held.find((h) => !h.went)
  );
  const [at, setAt] = useState(() => (held ? timeOf(held) : justNow()));
  /** The tutor's own homework picks; until they touch them, what the written status names, else
   *  what fits the student's week. */
  const [picked, setPicked] = useState<string[] | null>(
    held?.draft?.homework?.filter((h) => ID_OF.has(h)) ?? null
  );
  /** What Zoom's transcript wrote. Asked for once, when the session has none yet. */
  const [written, setWritten] = useState<string | null>(held?.written ?? null);
  /** The transcript is there, and no status could be written from it. */
  const [unwritten, setUnwritten] = useState(false);
  const [asking, setAsking] = useState(!!held && !held.written && !held.went && !!v.code?.zoom);
  /** The email once the tutor has changed a word of it. */
  const [own, setOwn] = useState<string | null>(held?.draft?.text ?? null);
  const [email, setEmail] = useState(v.code?.parentEmail ?? "");
  const [busy, setBusy] = useState(false);
  /** Homework set from here: never set twice when Send is pressed again after an error. */
  const [set, setSet] = useState(false);
  const [said, setSaid] = useState<{ tone: "done" | "problem"; text: string } | null>(null);
  /** It has gone, before this page or from it. */
  const [went, setWent] = useState<OwnSent | null>(held?.went ?? null);
  /** Copied, or opened in their own email: it stays here to be sent another way, and nothing more is kept. */
  const out = useRef(false);
  const [kept, setKept] = useState<{ ok: boolean; text: string } | null>(
    held?.draft ? { ok: true, text: "Your edits are kept" } : null
  );
  const work = useMemo(() => homeworkFor(v, []), [v]);
  const homework = useMemo(
    () => picked ?? (written ? homeworkIn(written) : null) ?? work.picks,
    [picked, written, work]
  );
  const start = startOf(at);
  const session = useMemo(
    () =>
      start && {
        start,
        minutes: at.minutes,
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        taught: [],
        homework,
      },
    [start, at.minutes, homework]
  );
  const draft = useMemo(
    () => (session ? draftCodeStatus(v, session, name) : null),
    [v, session, name]
  );
  const due = dueFor(v.next?.at ?? null, Date.now());
  // the written one's homework sentence always names what is ticked
  const text =
    own ?? (written ? withHomework(written, v.first, homework, due) : (draft?.text ?? ""));
  useEffect(() => {
    if (!asking || !held) return;
    let live = true;
    void askOwnStatus({ sessionId: held.id })
      .catch(() => null)
      .then((r) => {
        if (!live) return;
        if (r?.ok && r.value.text) setWritten(r.value.text);
        else if (r?.ok) setUnwritten(r.value.heard);
        setAsking(false);
      });
    return () => {
      live = false;
    };
  }, [asking, held]);
  // what the tutor changed is kept a moment after they stop, and as they leave
  const mine = JSON.stringify([own, picked]);
  const saved = useRef(mine);
  const keep = useRef(() => {});
  keep.current = () => {
    if (!held || readOnly || went || out.current || busy || mine === saved.current) return;
    const before = saved.current;
    saved.current = mine;
    const failed = (text: string) => {
      if (saved.current === mine) saved.current = before;
      setKept({ ok: false, text });
    };
    actionKeepCodeDraft({
      studentClerkId: v.clerkId,
      sessionId: held.id,
      text: own,
      homework: picked,
    }).then(
      (r) =>
        r.ok
          ? setKept(
              own === null && picked === null ? null : { ok: true, text: "Your edits are kept" }
            )
          : failed(r.error),
      () => failed("Your changes weren't kept. Check the connection.")
    );
  };
  useEffect(() => {
    const id = window.setTimeout(() => keep.current(), KEEP_AFTER);
    return () => window.clearTimeout(id);
  }, [mine, busy]);
  useEffect(() => () => keep.current(), []);
  // what was said goes when the tutor changes something, not when the page is read again after a send
  useEffect(() => setSaid(null), [own, picked, at, written]);
  const problem = (words: string) => setSaid({ tone: "problem", text: words });

  const flipHomework = (skill: string) => {
    const now = flipped(homework, skill);
    setPicked(now);
    // the email's homework sentence always names what is ticked
    setOwn((was) => was && withHomework(was, v.first, now, due));
  };

  /** Sets the homework the email names. True once it is set. */
  const assign = async () => {
    if (homework.length === 0 || set) return true;
    const a = await actionAssign({
      studentClerkId: v.clerkId,
      skillIds: homework.map((h) => ID_OF.get(h)).filter((x): x is string => !!x),
      dueOn: due,
    }).catch(() => null);
    if (!a?.ok) problem(`${a?.error ?? "The homework wasn't set."} Nothing was sent.`);
    else setSet(true);
    return !!a?.ok;
  };
  const andHomework = homework.length > 0 ? " The homework is set." : "";

  const send = async () => {
    if (!draft) return;
    // what is on the screen is what goes: a transcript that comes later changes nothing
    setAsking(false);
    setBusy(true);
    if (await assign()) {
      const r = await actionSendCodeStatus({
        studentClerkId: v.clerkId,
        email,
        subject: draft.subject,
        text,
        sessionId: held?.id,
      }).catch(() => null);
      if (r?.ok) {
        setSaid({ tone: "done", text: `Sent to ${email.trim()}.${andHomework}` });
        setWent({ at: new Date().toISOString(), text, how: "karman" });
        onKept();
      } else problem(r?.error ?? "It didn't send. Check the connection.");
    }
    setBusy(false);
  };

  const byHand = async (how: "copy" | "mail") => {
    if (!draft) return;
    setAsking(false);
    setBusy(true);
    if (await assign()) {
      const went =
        how === "mail" ||
        (await navigator.clipboard.writeText(text).then(
          () => true,
          () => false
        ));
      if (!went) problem("Copying was blocked. Select the words instead.");
      else {
        if (how === "mail")
          window.location.href = mailtoLink(EMAIL.test(email.trim()) ? [email.trim()] : [], {
            subject: draft.subject,
            text,
          });
        const kept = await actionKeepCodeStatus({
          studentClerkId: v.clerkId,
          text,
          sessionId: held?.id,
          how,
        }).catch(() => null);
        if (kept?.ok) out.current = true;
        const did = `${how === "mail" ? "Opened in your email." : "Copied."}${andHomework}`;
        if (kept?.ok) setSaid({ tone: "done", text: did });
        // it still shows as one to send, so it says why
        else problem(`${did} ${kept?.error ?? "It wasn't kept here. The copy you have is fine."}`);
        // either way the homework is set, so the page is read again
        onKept();
      }
    }
    setBusy(false);
  };

  if (went) return <SentStatus first={v.first} went={went} said={said?.text} />;

  const ready = !!draft && text.trim().length > 0 && !readOnly && !busy;
  const sends = !!v.code?.sends;

  return (
    <section className={`${glass} ${s.panel}`} aria-labelledby="write">
      <header>
        <h2 id="write">Write to {v.first}&apos;s parents</h2>
        {kept?.ok && <small role="status">{kept.text}</small>}
      </header>
      <div className={st.write}>
        <div>
          {sends && (
            <label className={st.to}>
              Parents&apos; email
              <input
                type="email"
                value={email}
                autoComplete="off"
                placeholder="name@gmail.com"
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          )}
          {!written && !asking && own === null && start && (
            <NoTranscript
              why={
                unwritten
                  ? "unwritten"
                  : whyNone(
                      v.code?.gap ?? null,
                      new Date(Date.parse(start) + at.minutes * 60_000).toISOString(),
                      Date.now()
                    )
              }
            />
          )}
          <textarea
            className={st.words}
            value={text}
            aria-label="Status"
            aria-busy={asking}
            maxLength={3800}
            readOnly={readOnly || busy}
            onChange={(e) => setOwn(e.target.value)}
          />
          {asking && own === null && (
            <p className={s.quiet} role="status">
              Checking Zoom for the transcript. This is written from {v.first}&apos;s practice.
            </p>
          )}
          {own !== null && (
            <button type="button" className={s.more} disabled={busy} onClick={() => setOwn(null)}>
              Undo my changes
            </button>
          )}
          <div className={st.sendBar}>
            {said && <Say tone={said.tone}>{said.text}</Say>}
            {kept && !kept.ok && <Say tone="problem">{kept.text}</Say>}
            {sends && (
              <button
                type="button"
                className={kit.go}
                disabled={!ready || !EMAIL.test(email.trim())}
                onClick={() => void send()}
              >
                {homework.length > 0 && !set ? "Send and set homework" : "Send"}
              </button>
            )}
            <button
              type="button"
              className={sends ? kit.quiet : kit.go}
              disabled={!ready}
              onClick={() => void byHand("mail")}
            >
              Open in my email
            </button>
            <button
              type="button"
              className={kit.quiet}
              disabled={!ready}
              onClick={() => void byHand("copy")}
            >
              Copy it
            </button>
          </div>
        </div>
        <div>
          <div className={st.when}>
            <label>
              Day
              <input
                type="date"
                value={at.day}
                onChange={(e) => setAt({ ...at, day: e.target.value })}
              />
            </label>
            <label>
              Started
              <input
                type="time"
                value={at.time}
                onChange={(e) => setAt({ ...at, time: e.target.value })}
              />
            </label>
            <label>
              Length
              <select
                value={at.minutes}
                onChange={(e) => setAt({ ...at, minutes: Number(e.target.value) })}
              >
                {LENGTHS.map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </select>
            </label>
          </div>
          {(work.offered.length > 0 || homework.length > 0) && (
            <div className={st.part}>
              <h3>Homework to set, due {dayIn(`${due}T12:00:00`)}</h3>
              <Pills
                name="Homework to set"
                of={[...new Set([...work.offered.slice(0, SHOW).map((p) => p.skill), ...homework])]}
                on={homework}
                most={MOST_HOMEWORK}
                off={set || busy}
                flip={flipHomework}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
