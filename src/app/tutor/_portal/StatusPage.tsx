"use client";

// After a Private session: the status to the parents, in four even tiles (founder, 2026-11-30).
//   Status         drafted in the founder's format (src/lib/tutor-portal/status.ts), edited freely
//   Send           to their portal and Messages, by email from Karman (replies come to the tutor) or
//                  from the tutor's own linked email; or copied, or opened in the tutor's email app
//   Session notes  a transcript or notes from any notetaker: pasted, a file, or fetched from
//                  Fireflies or Zoom; the draft is made again from them. Private to the tutor.
//   Homework       recommended from what was taught and what is still weak, preselected, set in
//                  one press; "Always assign after each session" sets it as the status goes out
import { useCallback, useEffect, useState } from "react";
import { SKILLS72 } from "@/lib/skills/ids72";
import { mailtoLink } from "@/lib/tutor-portal/status";
import type { StatusDraft } from "@/lib/tutor-portal/status-server";
import { ping, tick } from "@/app/dashboard/student/_portal/sound";
import { Empty } from "./Bits";
import { actionAssign } from "./actions";
import { actionAutoHomework } from "./plan-actions";
import {
  actionDraftStatus,
  actionFetchTranscript,
  actionSaveTranscript,
  actionSendStatus,
} from "./status-actions";
import { useTutor } from "./tutorData";
import t from "./tutor.module.css";

const ID_OF = new Map(SKILLS72.map((s) => [s.name, s.id]));
type Channel = "portal" | "chat" | "email" | "linked";
const inAWeek = () => new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);

export default function StatusPage({
  bookingId,
  reviewed,
  onDone,
}: {
  bookingId: string;
  reviewed: number;
  onDone: () => void;
}) {
  const { readOnly } = useTutor();
  const [draft, setDraft] = useState<StatusDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [via, setVia] = useState<Set<Channel>>(new Set(["portal", "chat"]));
  const [busy, setBusy] = useState<string | null>(null);
  const [sent, setSent] = useState<Channel[] | null>(null);
  const [said, setSaid] = useState<string | null>(null);

  const load = useCallback(() => {
    actionDraftStatus({ bookingId, reviewed }).then((r) => {
      if (!r.ok) return setError(r.error);
      setDraft(r.value);
      setSubject(r.value.subject);
      setText(r.value.text);
      setVia(
        new Set<Channel>([
          "portal",
          ...(r.value.can.chat ? (["chat"] as const) : []),
          ...(r.value.can.linked
            ? (["linked"] as const)
            : r.value.can.email
              ? (["email"] as const)
              : []),
        ])
      );
      if (r.value.alreadySent) setSent(["portal"]);
    });
  }, [bookingId, reviewed]);
  useEffect(load, [load]);

  if (error)
    return (
      <section className={t.glass}>
        <Empty title="The status didn't open" line={error} />
      </section>
    );
  if (!draft)
    return (
      <div className={t.split}>
        <div className={t.skeleton} />
        <div className={t.skeleton} />
      </div>
    );

  const toggle = (c: Channel) => {
    tick();
    setVia((v) => {
      const next = new Set(v);
      if (next.has(c)) next.delete(c);
      else {
        next.add(c);
        if (c === "linked") next.delete("email");
        if (c === "email") next.delete("linked");
      }
      next.add("portal");
      return next;
    });
  };

  const send = async (channels: Channel[]) => {
    setBusy("send");
    setSaid(null);
    const res = await actionSendStatus({ bookingId, subject, text, via: channels });
    setBusy(null);
    if (!res.ok) return setSaid(res.error);
    ping();
    setSent(res.value);
    if (draft.autoHomework && draft.recommend.length > 0) {
      const ids = draft.recommend.map((r) => ID_OF.get(r.skill)).filter((x): x is string => !!x);
      const a = await actionAssign({
        studentClerkId: draft.studentClerkId,
        skillIds: ids,
        dueOn: inAWeek(),
      });
      setSaid(a.ok ? "Homework set too, as you asked for every session." : a.error);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${text}`);
      tick();
      setSaid("Copied. Paste it into a text or an email.");
    } catch {
      setSaid("Copying isn't allowed here. Select the text and copy it.");
    }
  };

  return (
    <div className={t.split}>
      <section className={`${t.glass} ${t.tall}`} aria-labelledby="status">
        <h2 id="status">
          Status
          <small>
            {draft.polished
              ? "Written from your notes"
              : draft.fromTranscript
                ? "Uses your notes"
                : "From the session"}
          </small>
        </h2>
        <label className={t.field}>
          Subject
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            maxLength={120}
            disabled={!!sent}
          />
        </label>
        <label className={t.field}>
          Status
          <textarea
            className={t.statusText}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={3800}
            disabled={!!sent}
          />
        </label>
      </section>

      <section className={t.glass} aria-labelledby="send">
        <h2 id="send">{sent ? "Sent" : `Send to ${draft.first}'s parents`}</h2>
        {sent ? (
          <div className={t.done}>
            <b>{draft.first}&apos;s parents have it</b>
            <p className={t.mute}>
              {[
                "In their portal",
                sent.includes("chat") ? "in Messages" : null,
                sent.includes("email") ? "by email" : null,
                sent.includes("linked") ? "from your email" : null,
              ]
                .filter(Boolean)
                .join(", ")}
              .
            </p>
            <button type="button" className={t.go} onClick={onDone}>
              Done
            </button>
          </div>
        ) : (
          <>
            <div className={t.channels} role="group" aria-label="Send by">
              <button type="button" aria-pressed disabled>
                Their portal
              </button>
              <button
                type="button"
                aria-pressed={via.has("chat")}
                disabled={!draft.can.chat}
                onClick={() => toggle("chat")}
              >
                Messages
              </button>
              <button
                type="button"
                aria-pressed={via.has("email")}
                disabled={!draft.can.email}
                onClick={() => toggle("email")}
              >
                Email from Karman
              </button>
              <button
                type="button"
                aria-pressed={via.has("linked")}
                disabled={!draft.can.linked}
                onClick={() => toggle("linked")}
                title={draft.can.linked ? undefined : "Link your email in Account"}
              >
                From my email
              </button>
            </div>
            {!draft.can.email && !draft.can.linked && (
              <p className={t.mute}>
                {draft.to.length === 0
                  ? "No parent email on file, so it goes to their portal."
                  : "Email is off on this server, so it goes to their portal."}
              </p>
            )}
            <div className={t.actions}>
              <button
                type="button"
                className={t.go}
                disabled={readOnly || busy !== null}
                onClick={() => send([...via])}
              >
                {busy === "send" ? "Sending" : "Send"}
              </button>
              <button type="button" className={t.soft} onClick={copy}>
                Copy
              </button>
              {draft.to.length > 0 && (
                <a className={t.soft} href={mailtoLink(draft.to, { subject, text })}>
                  Open in my email app
                </a>
              )}
            </div>
            <button
              type="button"
              className={t.plain}
              disabled={readOnly || busy !== null}
              onClick={() => send(["portal"])}
            >
              I sent it myself: save it to their portal
            </button>
          </>
        )}
        {said && (
          <p className={t.mute} role="status">
            {said}
          </p>
        )}
      </section>

      <HomeworkTile draft={draft} readOnly={readOnly} />

      <NotesTile bookingId={bookingId} readOnly={readOnly || !!sent} onSaved={load} />
    </div>
  );
}

function NotesTile({
  bookingId,
  readOnly,
  onSaved,
}: {
  bookingId: string;
  readOnly: boolean;
  onSaved: () => void;
}) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [key, setKey] = useState("");
  const done = (r: { ok: boolean; error?: string }, good: string) => {
    setBusy(false);
    setMsg(r.ok ? good : (r.error ?? "That didn't work."));
    if (r.ok) {
      setBody("");
      onSaved();
    }
  };
  return (
    <section className={`${t.glass} ${t.wide}`} aria-labelledby="snotes">
      <h2 id="snotes">
        Session notes
        <small>Only you see these</small>
      </h2>
      <p className={t.mute} style={{ padding: "0 4px" }}>
        Paste a transcript or notes from Zoom, Fireflies, Granola, Wispr or any notetaker. The
        status is written again from them.
      </p>
      <label className={t.field}>
        Transcript or notes
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          disabled={readOnly}
          rows={4}
        />
      </label>
      <div className={t.actions}>
        <button
          type="button"
          className={t.go}
          disabled={readOnly || busy || body.trim().length < 20}
          onClick={async () => {
            setBusy(true);
            done(
              await actionSaveTranscript({ bookingId, body, source: "paste" }),
              "Added. The status uses it now."
            );
          }}
        >
          Use these notes
        </button>
        <label className={t.soft} aria-disabled={readOnly}>
          Upload a file
          <input
            type="file"
            accept=".txt,.vtt,.srt,.md,text/plain"
            hidden
            disabled={readOnly}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (file.size > 400_000)
                return setMsg("That file is too big. Paste the part you need.");
              setBusy(true);
              done(
                await actionSaveTranscript({
                  bookingId,
                  body: await file.text(),
                  source: "upload",
                }),
                "Added. The status uses it now."
              );
            }}
          />
        </label>
      </div>
      <div className={t.actions}>
        <button
          type="button"
          className={t.plain}
          disabled={readOnly || busy}
          onClick={async () => {
            setBusy(true);
            done(await actionFetchTranscript({ bookingId, from: "zoom" }), "Fetched from Zoom.");
          }}
        >
          Get it from Zoom
        </button>
        <button
          type="button"
          className={t.plain}
          disabled={readOnly || busy}
          onClick={async () => {
            setBusy(true);
            done(
              await actionFetchTranscript({
                bookingId,
                from: "fireflies",
                ...(key.trim() ? { key: key.trim() } : {}),
              }),
              "Fetched from Fireflies."
            );
          }}
        >
          Get it from Fireflies
        </button>
      </div>
      {msg?.includes("Fireflies key") && (
        <label className={t.field}>
          Fireflies key, for this one fetch
          <input
            value={key}
            onChange={(e) => setKey(e.target.value)}
            type="password"
            autoComplete="off"
          />
        </label>
      )}
      {msg && (
        <p className={t.mute} role="status">
          {msg}
        </p>
      )}
    </section>
  );
}

function HomeworkTile({ draft, readOnly }: { draft: StatusDraft; readOnly: boolean }) {
  const [picked, setPicked] = useState(() => new Set(draft.recommend.map((r) => r.skill)));
  const [auto, setAuto] = useState(draft.autoHomework);
  const [msg, setMsg] = useState<string | null>(null);
  const [set, setSet] = useState(false);
  return (
    <section className={t.glass} aria-labelledby="rec">
      <h2 id="rec">Homework</h2>
      {draft.recommend.length === 0 ? (
        <Empty
          title="Nothing to add"
          line={`${draft.first} already has homework on what you taught.`}
        />
      ) : (
        <ul className={t.recs}>
          {draft.recommend.map((r) => (
            <li key={r.skill}>
              <label>
                <input
                  type="checkbox"
                  checked={picked.has(r.skill)}
                  disabled={readOnly || set}
                  onChange={() =>
                    setPicked((p) => {
                      const next = new Set(p);
                      if (next.has(r.skill)) next.delete(r.skill);
                      else next.add(r.skill);
                      return next;
                    })
                  }
                />
                <span>
                  <b>{r.skill}</b>
                  <span>{r.why}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <div className={t.actions}>
        {draft.recommend.length > 0 && (
          <button
            type="button"
            className={t.go}
            disabled={readOnly || set || picked.size === 0}
            onClick={async () => {
              const ids = [...picked].map((s) => ID_OF.get(s)).filter((x): x is string => !!x);
              const r = await actionAssign({
                studentClerkId: draft.studentClerkId,
                skillIds: ids,
                dueOn: inAWeek(),
              });
              if (r.ok) {
                ping();
                setSet(true);
              }
              setMsg(r.ok ? `Set, due in a week.` : r.error);
            }}
          >
            {set ? "Set" : `Assign ${picked.size}`}
          </button>
        )}
      </div>
      <label className={t.toggle}>
        <input
          type="checkbox"
          checked={auto}
          disabled={readOnly}
          onChange={async (e) => {
            const on = e.target.checked;
            setAuto(on);
            const r = await actionAutoHomework({ studentClerkId: draft.studentClerkId, on });
            if (!r.ok) {
              setAuto(!on);
              setMsg(r.error);
            }
          }}
        />
        Always assign after each session with {draft.first}
      </label>
      {msg && (
        <p className={t.mute} role="status">
          {msg}
        </p>
      )}
    </section>
  );
}
