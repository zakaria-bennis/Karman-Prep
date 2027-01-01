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
  startOf,
  timeProblem,
  type SessionTime,
} from "@/lib/tutor-portal/code-status";
import {
  addHomework,
  homeworkIn,
  homeworkOf,
  mailtoLink,
  MOST_HOMEWORK,
  NEXT,
  NONE_NAMED,
  withHomework,
  withNext,
  withTime,
} from "@/lib/tutor-portal/status";
import { dueFor } from "@/lib/tutor-portal/tasks";
import { whyNone } from "@/lib/tutor-portal/no-transcript";
import type { DraftMark, OwnDraft, OwnSent, StudentView } from "@/lib/tutor-portal/types";
import { SKILLS72 } from "@/lib/skills/ids72";
import { setWords } from "@/lib/tutor-portal/give-words";
import { actionAssign } from "./actions";
import {
  actionKeepCodeDraft,
  actionKeepCodeStatus,
  actionReopenCodeStatus,
  actionSendCodeStatus,
} from "./code-status-actions";
import { askOwnStatus } from "./askStatus";
import { dayIn, useTutor } from "./tutorData";
import { copyNow, localDay, Pills, SessionTimes, timeOf, Unnamed } from "./CodeStatusParts";
import { NoTranscript } from "./NoTranscript";
import { EMAIL, wentTo } from "./parentsEmail";
import { SendAgain } from "./SendAgain";
import { SentStatus } from "./SentStatus";
import { Empty, Full } from "./Bits";
import { zoneHere } from "./useFits";
import {
  asLeft,
  emailFor,
  nextMark,
  remember,
  rememberEmail,
  remembered,
  upToDate,
  type Told,
} from "./statusMemory";
import st from "./statuses.module.css";
import s from "./student.module.css";

const ID_OF = new Map(SKILLS72.map((k) => [k.name, k.id]));
/** Homework offered at once. */
const SHOW = 4;
/** The most characters a status holds (code-status-actions.ts). */
const MOST_WORDS = 3800;
/** Changes are kept this long after the last one. */
const KEEP_AFTER = 1000;
/** Why isn't known, unless this device is offline. */
const unkept = () =>
  `Your changes weren't kept. ${navigator.onLine ? "Try again." : "Check the connection."}`;
const HOMEWORK_SET = "The homework is set.";
/** The answer was lost on its way here: pressed again, it goes once. */
const UNSURE =
  "We couldn't tell if it was sent. Check the connection and press Send again today: with the same words, the parents get it only once.";
const SENT_ALREADY = "This status has already been sent.";
const MISSED =
  "This session is marked as missed, so nothing was sent. If they did come, press They did come first.";
/** After "It wasn't sent": only the words are taken back. */
const HOMEWORK_STAYS =
  "The homework is still set. To take it back, open this student on the Homework page.";
const EDITS_KEPT = { ok: true, text: "Your edits are kept" };

/** About no session on the Schedule: the status says no time unless the tutor fills one in. */
const NO_TIME: SessionTime = { day: "", time: "", minutes: 60 };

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
  const [held] = useState(() => {
    const all = (v.code?.held ?? []).map(asLeft);
    return asked ? all.find((h) => h.id === asked) : all.find((h) => !h.went);
  });
  /** Words about no session on the Schedule are kept only while this page is open. */
  const key = held?.id ?? `student:${v.clerkId}`;
  const [left] = useState(() => (held ? held.draft : (remembered(key) ?? null)));
  /** The next session this page goes by, which Send takes along. */
  const [next, setNext] = useState(v.code?.next ?? null);
  const [opened] = useState(() => (left?.text ? upToDate(left.text, left.next, next) : null));
  /** About no session: this letter, until it has gone. */
  const [letter, setLetter] = useState(() => remembered(key)?.letter ?? crypto.randomUUID());
  const [at, setAt] = useState(() => remembered(key)?.at ?? (held ? timeOf(held) : NO_TIME));
  /** The homework ticked by the tutor, or ticked when they first changed a word; until then, what the written
   *  status names, else what fits the student's week. */
  const [picked, setPicked] = useState<readonly string[] | null>(
    left?.homework?.filter((h) => ID_OF.has(h)) ?? null
  );
  /** What Zoom's transcript wrote. Asked for once, when the session has none yet. */
  const [written, setWritten] = useState<string | null>(held?.written ?? null);
  /** The transcript is there, and no status could be written from it. */
  const [unwritten, setUnwritten] = useState(false);
  const [asking, setAsking] = useState(!!held && !held.written && !held.went && !!v.code?.zoom);
  /** The email once the tutor has changed a word of it. */
  const [own, setOwn] = useState<string | null>(opened?.text ?? left?.text ?? null);
  const [email, setEmail] = useState(() => emailFor(v.clerkId, v.code?.parentEmail ?? ""));
  const [busy, setBusy] = useState(false);
  /** The homework set from here, and for when: the same is never set twice when Send is pressed again. */
  const [set, setSet] = useState<string | null>(null);
  const [said, setSaid] = useState<Told | null>(opened?.told ?? null);
  /** It has gone, before this page or from it. */
  const [went, setWent] = useState<OwnSent | null>(held?.went ?? null);
  /** Where it went from this page. */
  const [to, setTo] = useState<string | null>(null);
  /** It was opened again as never sent, and the homework it set stays. */
  const [still, setStill] = useState(false);
  const unsaved = remembered(key)?.saved === false;
  const [kept, setKept] = useState<{ ok: boolean; text: string } | null>(
    held?.draft && !unsaved ? EDITS_KEPT : null
  );
  /** Another page changed the words since this one opened: the tutor says which stay. */
  const [newer, setNewer] = useState<OwnDraft | null>(null);
  const work = useMemo(() => homeworkFor(v, []), [v]);
  // what is set is what the email names, whoever wrote its sentence
  const {
    skills: homework,
    due,
    none,
    stop,
  } = useMemo(
    () =>
      homeworkOf(
        own ?? "",
        picked ?? (written ? homeworkIn(written) : null) ?? work.picks,
        dueFor(next?.start ?? null, Date.now(), zoneHere()),
        localDay(new Date())
      ),
    [own, picked, written, work, next]
  );
  const start = startOf(at);
  const draft = useMemo(
    () =>
      draftCodeStatus(
        v.code ? { ...v, code: { ...v.code, next } } : v,
        { start, minutes: at.minutes, zone: zoneHere(), taught: [], homework },
        name
      ),
    [v, next, start, at.minutes, homework, name]
  );
  const setting = JSON.stringify([[...homework].sort(), due]);
  const isSet = set === setting;
  /** What became of it, in words. */
  const became = useRef(HOMEWORK_SET);
  /** The words with the session's time as it is put in here. */
  const timed = (words: string, of = at) => {
    const from = startOf(of);
    const end = from && new Date(Date.parse(from) + of.minutes * 60_000).toISOString();
    return end ? withTime(words, { start: from, end, zone: zoneHere() }) : words;
  };
  const wrongTime = timeProblem(at, !!held);
  const moved = !!held && JSON.stringify(at) !== JSON.stringify(timeOf(held));
  // the written one's homework sentence always names what is ticked
  const base =
    written &&
    withHomework(
      withNext(written, NEXT.exec(written)?.[0] ?? "", next, { zone: zoneHere() }),
      ...([v.first, homework, due, next] as const)
    );
  const text = own ?? (base ? (moved ? timed(base) : base) : draft.text);
  /** Ticked, and the words have no sentence of it: said once they are to go. */
  const unnamed = homework.length > 0 && homeworkIn(text) === null;
  const [pressed, setPressed] = useState(false);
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
  const saved = useRef(unsaved ? "" : JSON.stringify([left?.text ?? null, left?.homework ?? null]));
  const seen = useRef<DraftMark | null>(
    held?.draft?.n ? { by: held.draft.by, n: held.draft.n } : null
  );
  /** Why the last save failed: said once, with what it stopped. */
  const reason = useRef("");
  /** Saves the words as they are. When they weren't, nothing is set or sent: "unkept" couldn't be saved, "stopped"
   *  says why itself. */
  const save = async (): Promise<"kept" | "unkept" | "stopped"> => {
    if (!held) return "kept";
    const before = saved.current;
    saved.current = mine;
    const r = await actionKeepCodeDraft({
      studentClerkId: v.clerkId,
      sessionId: held.id,
      text: own,
      homework: picked && [...picked],
      next,
      mark: nextMark(),
      seen: seen.current,
    }).catch(() => ({ ok: false as const, error: unkept() }));
    if (r.ok && !r.value) {
      const now = remembered(key);
      // typed on since: those words have a save of their own to come
      if (now && now.text === own && now.homework === picked) remember(key, { saved: true });
      setKept(own === null && picked === null ? null : EDITS_KEPT);
      return "kept";
    }
    if (saved.current === mine) saved.current = before;
    if (!r.ok) {
      setKept({ ok: false, text: r.error });
      reason.current = r.error;
      return "unkept";
    }
    setKept(null);
    if (r.value && "missed" in r.value) {
      setSaid({ tone: "problem", text: MISSED });
      // the page around it shows it as missed, with the way to take that back
      onKept();
    } else if (r.value && "newer" in r.value) setNewer(r.value.newer);
    else if (r.value) elsewhere(r.value.sent);
    return "stopped";
  };
  /** Another page sent it, or took it out by hand: it shows as it went, with what was typed here beside it. */
  const elsewhere = (sent: OwnSent) => {
    // typed on while the save was on its way
    const typed = remembered(key)?.text ?? own;
    remember(key, {
      text: null,
      homework: null,
      saved: true,
      went: sent,
      reopened: undefined,
      unsent: typed && typed !== sent.text ? typed : undefined,
    });
    setSaid(
      sent.how === "copy" || sent.how === "mail" ? null : { tone: "done", text: SENT_ALREADY }
    );
    setWent(sent);
    onKept();
  };
  const keep = useRef(() => {});
  keep.current = () => {
    if (!readOnly && !went && !newer && !busy && mine !== saved.current) void save();
  };
  // this page is read once: leaving it and coming back opens what was typed, saved yet or not
  useEffect(() => {
    if (readOnly || mine === saved.current) return;
    remember(key, {
      text: own,
      homework: picked,
      next,
      saved: false,
      seen: [...(remembered(key)?.seen ?? []), ...(seen.current ? [seen.current] : [])],
    });
  }, [key, mine, own, picked, next, readOnly]);
  useEffect(() => {
    const id = window.setTimeout(() => keep.current(), KEEP_AFTER);
    return () => window.clearTimeout(id);
  }, [mine, busy, newer]);
  useEffect(() => () => keep.current(), []);
  const choose = (theirs: boolean) => {
    if (!newer) return;
    seen.current = { by: newer.by, n: newer.n };
    if (theirs) {
      saved.current = JSON.stringify([newer.text, newer.homework]);
      const now = newer.text ? upToDate(newer.text, newer.next, next) : null;
      setOwn(now?.text ?? newer.text);
      setSaid(now?.told ?? null);
      setPicked(newer.homework);
      setKept(EDITS_KEPT);
    } else saved.current = "";
    remember(key, {
      ...(theirs ? { text: newer.text, homework: newer.homework } : {}),
      saved: theirs,
      seen: [...(remembered(key)?.seen ?? []), seen.current],
    });
    setNewer(null);
  };
  // what was said goes when the tutor changes something, not when the page is read again after a send, nor as it goes
  useEffect(() => {
    if (!went) setSaid((was) => (was?.of && was.of === own ? was : null));
  }, [own, picked, at, written, went]);
  const problem = (words: string) => setSaid({ tone: "problem", text: words });

  const flipHomework = (skill: string) => {
    const now = flipped(homework, skill);
    setPicked(now);
    // the email's homework sentence always names what is ticked
    setOwn((was) => was && withHomework(was, v.first, now, due, next));
  };

  const skillIds = homework.map((h) => ID_OF.get(h)).filter((x): x is string => !!x);
  const nowSet = (done: { value: number; had?: string[] }) => {
    setSet(setting);
    became.current = setWords(v.first, skillIds, done, HOMEWORK_SET);
    // the email keeps naming what was set: read again, the student's page would offer other skills
    setPicked(homework);
  };

  /** Sets the homework the words name, when they go out by hand. True once it is set. */
  const assign = async (how: "copy" | "mail") => {
    if (homework.length === 0 || isSet) return true;
    const a = await actionAssign({
      studentClerkId: v.clerkId,
      skillIds,
      dueOn: due,
    }).catch(() => null);
    if (!a?.ok)
      problem(
        `${a?.error ?? "The homework wasn't set."} ${how === "copy" ? "Only the words were copied." : "Nothing was sent."}`
      );
    else nowSet(a);
    return !!a?.ok;
  };
  const andHomework = () => (homework.length > 0 ? ` ${became.current}` : "");

  /** It has gone: this page shows it so, and nothing of it is left to keep. */
  const gone = (how: OwnSent["how"], said: string) => {
    setStill(false);
    const sent = { at: new Date().toISOString(), text, how };
    remember(key, {
      text: null,
      homework: null,
      saved: true,
      set: homework.length > 0,
      ...{ at: undefined, letter: undefined, next },
      ...(held ? { went: sent, reopened: undefined } : {}),
    });
    setLetter(crypto.randomUUID());
    setSaid({ tone: "done", text: said });
    setWent(sent);
  };

  const when = { start: start ?? undefined, minutes: at.minutes };
  const send = async () => {
    if (stop) return problem(stop);
    if (unnamed) return setPressed(true);
    if (!held) remember(key, { letter });
    // what is on the screen is what goes: a transcript that comes later changes nothing
    setAsking(false);
    setBusy(true);
    const safe = await save();
    if (safe === "unkept") problem(`This status wasn't sent. ${reason.current}`);
    if (safe === "kept") {
      const r = await actionSendCodeStatus({
        studentClerkId: v.clerkId,
        email,
        text,
        sessionId: held?.id,
        ...when,
        zone: zoneHere(),
        ...{ next, letter: held ? undefined : letter },
        // set with the email, or neither goes
        ...(skillIds.length > 0 && { homework: { skillIds, dueOn: due } }),
      }).catch(() => null);
      if (r?.ok) {
        if (r.value && !isSet) nowSet(r.value);
        setTo(email.trim());
        gone("karman", `Sent to ${email.trim()}.${andHomework()}`);
        onKept();
      } else {
        // the next session was another one: the page goes on with the one there is, and the next press sends
        const right = r && "right" in r ? r.right : undefined;
        if (right) {
          setNext(right.next);
          if (own !== null) setOwn(right.text);
          onKept();
        }
        setSaid({
          ...{ tone: "problem", text: r?.error ?? UNSURE },
          of: own !== null ? right?.text : undefined,
        });
        // another page sent it: asked again, the server says what went, and this page shows it
        if (r?.error === SENT_ALREADY) await save();
      }
    }
    setBusy(false);
  };

  const byHand = async (how: "copy" | "mail") => {
    if (stop) return problem(stop);
    if (unnamed) return setPressed(true);
    // first, inside the press: Safari allows no copy after a wait
    const copied = how === "mail" || copyNow(text);
    setAsking(false);
    setBusy(true);
    const safe = (await copied) ? await save() : null;
    if (!safe) problem("Copying was blocked. Select the words instead.");
    else if (safe === "unkept")
      problem(
        `${
          how === "copy"
            ? "Only the words were copied. No homework was set."
            : "Your email wasn't opened, and nothing was sent."
        } ${reason.current}`
      );
    else if (safe === "kept" && (await assign(how))) {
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
        ...when,
      }).catch(() => null);
      const did = `${how === "mail" ? "Opened in your email." : "Copied."}${andHomework()}`;
      if (kept?.ok) gone(how, did);
      // it still shows as one to send, so it says why
      else problem(`${did} ${kept?.error ?? "It wasn't kept here. The copy you have is fine."}`);
      // either way the homework is set, so the page is read again
      onKept();
    }
    setBusy(false);
  };

  /** Copied or opened in their own email, and never sent. */
  const reopen = async () => {
    const words = went?.text ?? "";
    const mark = nextMark();
    const r = await actionReopenCodeStatus({
      studentClerkId: v.clerkId,
      sessionId: held?.id,
      text: words,
      mark,
    }).catch(() => null);
    if (!r?.ok) return r?.error ?? "That didn't save. Check the connection.";
    const homework = homeworkIn(words) ?? [];
    const typed = remembered(key)?.unsent;
    setStill(remembered(key)?.set ?? homework.length > 0);
    seen.current = mark;
    saved.current = JSON.stringify([words, homework]);
    remember(key, {
      text: words,
      homework,
      saved: true,
      went: undefined,
      reopened: Date.now(),
      seen: [mark],
      unsent: undefined,
    });
    const now = upToDate(words, remembered(key)?.next, next);
    setOwn(typed ?? now.text);
    // typed on this page before another took it out: the tutor says which stay
    if (typed) setNewer({ text: words, homework, ...mark });
    setPicked(homework);
    // about no session, they live only while this page is open
    setKept(held ? EDITS_KEPT : null);
    setSaid(now.told);
    setWent(null);
    onKept();
    return null;
  };

  if (asked && !held)
    return (
      <section className={`${glass} ${s.panel}`}>
        <Empty
          title="This status didn't open"
          line="Its session is canceled, still to come, or more than two weeks old."
        />
      </section>
    );
  if (went)
    return (
      <SentStatus
        first={v.first}
        went={went}
        said={said?.text}
        unsent={remembered(key)?.unsent}
        again={
          v.code?.sends &&
          went.how === "karman" &&
          !readOnly && (
            <SendAgain
              clerkId={v.clerkId}
              sessionId={held?.id}
              text={went.text ?? ""}
              sentTo={to ?? wentTo(v, went)}
              saved={v.code.parentEmail}
              onSent={(email, at) => {
                const now = { ...went, at };
                if (held) remember(key, { went: now });
                setTo(email);
                setWent(now);
                setSaid({ tone: "done", text: `Sent again to ${email}.` });
                onKept();
              }}
            />
          )
        }
        onReopen={
          (went.how === "copy" || went.how === "mail") && went.text && !readOnly
            ? reopen
            : undefined
        }
      />
    );

  const ready = text.trim().length > 0 && !readOnly && !busy && !newer && !wrongTime;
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
                onChange={(e) => {
                  setEmail(e.target.value);
                  rememberEmail(v.clerkId, e.target.value, v.code?.parentEmail ?? "");
                }}
              />
            </label>
          )}
          {!written && !asking && own === null && (start || v.code?.gap) && (
            <NoTranscript
              why={
                unwritten
                  ? "unwritten"
                  : whyNone(
                      v.code?.gap ?? null,
                      new Date((start ? Date.parse(start) : 0) + at.minutes * 60_000).toISOString(),
                      Date.now()
                    )
              }
            />
          )}
          {newer && (
            <div className={st.sendBar}>
              <Say tone="problem">You changed this status on another page.</Say>
              <button type="button" className={kit.quiet} onClick={() => choose(true)}>
                Use those words
              </button>
              <button type="button" className={kit.quiet} onClick={() => choose(false)}>
                Keep these
              </button>
            </div>
          )}
          <textarea
            className={st.words}
            value={text}
            aria-label="Status"
            aria-busy={asking}
            maxLength={MOST_WORDS}
            readOnly={readOnly || busy}
            onChange={(e) => {
              // the homework ticked now stays with these words, whatever the student's week says later
              setPicked((was) => was ?? homework);
              setOwn(e.target.value);
            }}
          />
          <Full of={text} most={MOST_WORDS} />
          {asking && own === null && (
            <p className={s.quiet} role="status">
              Checking Zoom for the transcript. This is written from {v.first}&apos;s practice.
            </p>
          )}
          {own !== null && (
            <button
              type="button"
              className={s.more}
              disabled={busy}
              onClick={() => {
                setOwn(null);
                setPicked(null);
              }}
            >
              Undo my changes
            </button>
          )}
          <div className={st.sendBar}>
            {said && <Say tone={said.tone}>{said.text}</Say>}
            {kept && !kept.ok && !said && <Say tone="problem">{kept.text}</Say>}
            {pressed && unnamed && (
              <Unnamed
                skills={homework}
                onAdd={() => setOwn(addHomework(text, v.first, homework, due))}
              />
            )}
            {still && <Say tone="done">{HOMEWORK_STAYS}</Say>}
            {none && <p className={`${s.quiet} ${st.line}`}>{NONE_NAMED}</p>}
            {wrongTime && !readOnly && (
              <p className={`${s.quiet} ${st.line}`} role="status">
                {wrongTime}
              </p>
            )}
            {sends && ready && !EMAIL.test(email.trim()) && (
              <p className={`${s.quiet} ${st.line}`} role="status">
                {email.trim() ? "Check" : "Add"} the parents&apos; email to send this.
              </p>
            )}
            {sends && (
              <button
                type="button"
                className={kit.go}
                disabled={!ready || !EMAIL.test(email.trim())}
                onClick={() => void send()}
              >
                {homework.length > 0 && !isSet ? "Send and set homework" : "Send"}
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
          <SessionTimes
            at={at}
            onChange={(now) => {
              setAt(now);
              if (held) remember(key, { at: now });
              // the letter tells the same time, whoever wrote its words
              setOwn((was) => was && timed(was, now));
            }}
          />
          {(work.offered.length > 0 || homework.length > 0) && (
            <div className={st.part}>
              <h3>Homework to set, due {dayIn(`${due}T12:00:00`)}</h3>
              <Pills
                name="Homework to set"
                of={[...new Set([...work.offered.slice(0, SHOW).map((p) => p.skill), ...homework])]}
                on={homework}
                most={MOST_HOMEWORK}
                off={busy}
                flip={flipHomework}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
