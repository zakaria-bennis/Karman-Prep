"use client";

// The status to a student's parents, for an outside tutor (the Tutor affiliate plan; founder,
// 2026-12-22: "we generate the status emails for you, based on the session, and you can edit it and send
// it to the parents in one click"). At the left, when the session was, what was taught, the homework it
// sets and the tutor's notes; at the right the email, already written in the founder's way from all of it
// and the student's own record (src/lib/tutor-portal/code-status.ts), to edit freely. Send sets the
// homework in the portal and emails the parents; what they were told is kept in the list below.
import { useEffect, useMemo, useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import { glass } from "@/components/portal-kit/kit";
import {
  coveredSkills,
  draftCodeStatus,
  homeworkFor,
  LENGTHS,
  MOST_HOMEWORK,
  MOST_TAUGHT,
  offeredSkills,
  startOf,
  type SessionTime,
} from "@/lib/tutor-portal/code-status";
import { mailtoLink, withHomework } from "@/lib/tutor-portal/status";
import { dueFor } from "@/lib/tutor-portal/tasks";
import type { StudentView } from "@/lib/tutor-portal/types";
import { SKILLS72 } from "@/lib/skills/ids72";
import { actionAssign } from "./actions";
import {
  actionKeepCodeStatus,
  actionSendCodeStatus,
  actionWriteCodeStatus,
} from "./code-status-actions";
import { dayIn, useTutor } from "./tutorData";
import st from "./statuses.module.css";
import s from "./student.module.css";

const NAMES = SKILLS72.map((k) => k.name);
const ID_OF = new Map(SKILLS72.map((k) => [k.name, k.id]));
/** Homework offered at once. */
const SHOW = 4;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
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

export function CodeStatus({ v, onKept }: { v: StudentView; onKept: () => void }) {
  const { name, readOnly } = useTutor();
  const [at, setAt] = useState(justNow);
  const [taught, setTaught] = useState<string[]>(() => {
    const covered = coveredSkills(v);
    return (covered.length > 0 ? covered : v.plan.map((p) => p.skill)).slice(0, MOST_TAUGHT);
  });
  /** The tutor's own homework picks; until they touch them, what fits what was taught. */
  const [picked, setPicked] = useState<string[] | null>(null);
  /** The email once it is no longer the plain draft: written from notes, or typed over. */
  const [own, setOwn] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [email, setEmail] = useState(v.code?.parentEmail ?? "");
  const [busy, setBusy] = useState<"write" | "send" | null>(null);
  /** Homework set from here: never set twice when Send is pressed again after an error. */
  const [set, setSet] = useState(false);
  const [said, setSaid] = useState<{ tone: "done" | "problem"; text: string } | null>(null);
  /** Skills typed in, beside the ones offered. */
  const [added, setAdded] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const offered = [...new Set([...offeredSkills(v), ...taught, ...added])];
  const type = (word: string) => {
    const found = NAMES.find((n) => n.toLowerCase() === word.trim().toLowerCase());
    if (!found) return setTyped(word);
    setTyped("");
    setAdded((was) => [...was, found]);
    setTaught((was) => (was.includes(found) ? was : [...was, found]));
  };
  const work = useMemo(() => homeworkFor(v, taught), [v, taught]);
  const homework = picked ?? work.picks;
  const start = startOf(at);
  const session = useMemo(
    () =>
      start && {
        start,
        minutes: at.minutes,
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        taught,
        homework,
      },
    [start, at.minutes, taught, homework]
  );
  const draft = useMemo(
    () => (session ? draftCodeStatus(v, session, name) : null),
    [v, session, name]
  );
  const text = own ?? draft?.text ?? "";
  const due = dueFor(null, Date.now());
  useEffect(() => setSaid(null), [text]);
  const problem = (words: string) => setSaid({ tone: "problem", text: words });

  const flipHomework = (skill: string) => {
    const now = flipped(homework, skill);
    setPicked(now);
    // the email's homework sentence always names what is ticked
    setOwn((was) => was && withHomework(was, v.first, now, due));
  };

  const write = async () => {
    if (!session) return;
    setBusy("write");
    const r = await actionWriteCodeStatus({
      studentClerkId: v.clerkId,
      ...session,
      taught: [...taught],
      homework: [...homework],
      notes,
    }).catch(() => null);
    setBusy(null);
    if (!r?.ok) return problem(r?.error ?? "Check the connection and try again.");
    setOwn(r.value);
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
    setBusy("send");
    if (await assign()) {
      const r = await actionSendCodeStatus({
        studentClerkId: v.clerkId,
        email,
        subject: draft.subject,
        text,
      }).catch(() => null);
      if (r?.ok) {
        setSaid({ tone: "done", text: `Sent to ${email.trim()}.${andHomework}` });
        onKept();
      } else problem(r?.error ?? "It didn't send. Check the connection.");
    }
    setBusy(null);
  };

  const byHand = async (how: "copy" | "mail") => {
    if (!draft) return;
    setBusy("send");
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
        await actionKeepCodeStatus({ studentClerkId: v.clerkId, text }).catch(() => null);
        setSaid({
          tone: "done",
          text: `${how === "mail" ? "Opened in your email." : "Copied."}${andHomework}`,
        });
        onKept();
      }
    }
    setBusy(null);
  };

  const ready = !!draft && text.trim().length > 0 && !readOnly && !busy;
  const sends = !!v.code?.sends;

  return (
    <section className={`${glass} ${s.panel}`} aria-labelledby="write">
      <header>
        <h2 id="write">Write to {v.first}&apos;s parents</h2>
      </header>
      <div className={st.write}>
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
          <div className={st.part}>
            <h3>What you taught</h3>
            {offered.length > 0 && (
              <Pills
                name="What you taught"
                of={offered}
                on={taught}
                most={MOST_TAUGHT}
                off={own !== null || !!busy}
                flip={(skill) => setTaught(flipped(taught, skill))}
              />
            )}
            {own === null && taught.length < MOST_TAUGHT && (
              <>
                <input
                  className={st.skill}
                  list="taught-skills"
                  value={typed}
                  aria-label="Add a skill you taught"
                  placeholder={offered.length > 0 ? "Add another skill" : "Type a skill"}
                  onChange={(e) => type(e.target.value)}
                />
                <datalist id="taught-skills">
                  {NAMES.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </>
            )}
          </div>
          {work.offered.length > 0 && (
            <div className={st.part}>
              <h3>Homework to set, due {dayIn(`${due}T12:00:00`)}</h3>
              <Pills
                name="Homework to set"
                of={[...new Set([...work.offered.slice(0, SHOW).map((p) => p.skill), ...homework])]}
                on={homework}
                most={MOST_HOMEWORK}
                off={set || !!busy}
                flip={flipHomework}
              />
            </div>
          )}
          {v.code?.writes && (
            <div className={st.part}>
              <h3>Your notes, or the transcript</h3>
              <textarea
                className={st.notes}
                value={notes}
                aria-label="Your notes, or the transcript"
                placeholder="What clicked, what was hard, anything their parents should know."
                maxLength={60_000}
                onChange={(e) => setNotes(e.target.value)}
              />
              <button
                type="button"
                className={kit.quiet}
                disabled={!ready || notes.trim().length === 0}
                onClick={() => void write()}
              >
                {busy === "write" ? "Writing" : "Write it from my notes"}
              </button>
            </div>
          )}
        </div>
        <div>
          {sends && (
            <label className={st.to}>
              Parents&apos; email
              <input
                type="email"
                value={email}
                autoComplete="off"
                placeholder="name@example.com"
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          )}
          <textarea
            className={st.words}
            value={text}
            aria-label="Status"
            aria-busy={busy === "write"}
            maxLength={3800}
            readOnly={readOnly || !!busy}
            onChange={(e) => setOwn(e.target.value)}
          />
          {own !== null && (
            <button type="button" className={s.more} disabled={!!busy} onClick={() => setOwn(null)}>
              Start again from the draft
            </button>
          )}
          <div className={st.sendBar}>
            {said && <Say tone={said.tone}>{said.text}</Say>}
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
      </div>
    </section>
  );
}
