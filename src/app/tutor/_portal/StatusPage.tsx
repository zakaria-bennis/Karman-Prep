"use client";

// After a Private session: the status to the parents, in four even tiles (founder, 2026-11-30).
//   Status         drafted in the founder's format (src/lib/tutor-portal/status.ts), edited freely
//   Send           to their portal and Messages, by email from Karman (replies come to the tutor) or
//                  from the tutor's own linked email; or copied, or opened in the tutor's email app
//   Homework       chosen from the session and the last 7 days, confirmed in one press; with
//                  "Always assign after each session" it is set as the status goes out
//   Session notes  the session's transcript, word for word; the draft is made again from it
// The draft is kept on the session as it is written (by the webhook when Zoom's transcript
// arrives, or on first open), and the tutor's edits are kept as they type, so a refresh or another
// device shows the same words.
// The lower two tiles are in StatusTiles.tsx.
import { useCallback, useEffect, useRef, useState } from "react";
import { mailtoLink, withHomework } from "@/lib/tutor-portal/status";
import type { StatusDraft } from "@/lib/tutor-portal/status-server";
import { Empty } from "./Bits";
import { actionAssign } from "./actions";
import { actionDraftStatus, actionKeepStatus, actionSendStatus } from "./status-actions";
import { HomeworkTile, inAWeek, NotesTile, skillIds } from "./StatusTiles";
import { useTutor } from "./tutorData";
import st from "./statuses.module.css";
import t from "./tutor.module.css";

type Channel = "portal" | "chat" | "email" | "linked";

export default function StatusPage({
  bookingId,
  reviewed,
  onDone,
  onSent,
  stacked = false,
  title,
}: {
  bookingId: string;
  reviewed: number;
  onDone: () => void;
  /** Told once it has gone out, so Chat's lists move it to Sent. */
  onSent?: () => void;
  /** One column, beside Chat's list of statuses (Statuses.tsx), not the page's two. */
  stacked?: boolean;
  /** The student's name, heading the status beside Chat's list. */
  title?: string;
}) {
  const { readOnly } = useTutor();
  const [draft, setDraft] = useState<StatusDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  // the email's subject is always the portal's own ("Maya Status (12/18)"): not edited (founder,
  // 2026-12-20)
  const subject = draft?.subject ?? "";
  const [via, setVia] = useState<Set<Channel>>(new Set(["portal", "chat"]));
  const [busy, setBusy] = useState<string | null>(null);
  const [sent, setSent] = useState<Channel[] | null>(null);
  const [said, setSaid] = useState<string | null>(null);

  // the words as last loaded or kept: an edit differing from them is kept after a pause
  const keptWords = useRef("");

  const load = useCallback(
    (fresh = false) => {
      actionDraftStatus({ bookingId, reviewed, fresh }).then((r) => {
        if (!r.ok) return setError(r.error);
        keptWords.current = `${r.value.subject}\n${r.value.text}`;
        setDraft(r.value);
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
    },
    [bookingId, reviewed]
  );
  useEffect(() => load(), [load]);

  // keep the tutor's edits a second after they stop typing
  useEffect(() => {
    const words = `${subject}\n${text}`;
    if (!draft || sent || readOnly || words === keptWords.current) return;
    const id = window.setTimeout(() => {
      actionKeepStatus({ bookingId, subject, text }).then((r) => {
        if (r.ok) keptWords.current = words;
      });
    }, 1000);
    return () => window.clearTimeout(id);
  }, [subject, text, draft, sent, readOnly, bookingId]);

  if (error)
    return (
      <section className={t.glass}>
        <Empty title="The status didn't open" line={error} />
      </section>
    );
  if (!draft)
    return (
      <div className={stacked ? st.stack : t.split}>
        <div className={t.skeleton} />
        <div className={t.skeleton} />
      </div>
    );

  const toggle = (c: Channel) => {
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
    setSent(res.value);
    onSent?.();
    if (draft.autoHomework && draft.picks.length > 0) {
      const a = await actionAssign({
        studentClerkId: draft.studentClerkId,
        skillIds: skillIds(draft.picks.map((p) => p.skill)),
        dueOn: inAWeek(),
      });
      setSaid(a.ok ? "Homework set too, as you asked for every session." : a.error);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${text}`);
      setSaid("Copied. Paste it into a text or an email.");
    } catch {
      setSaid("Copying isn't allowed here. Select the text and copy it.");
    }
  };

  return (
    <div className={stacked ? st.stack : t.split}>
      <section className={stacked ? t.glass : `${t.glass} ${t.tall}`} aria-labelledby="status">
        <h2 id="status">
          {title ?? "Status"}
          <small>
            {draft.edited
              ? "Your edits are kept"
              : draft.polished
                ? "Written from your notes"
                : draft.fromTranscript
                  ? "Uses your notes"
                  : "From the session"}
          </small>
        </h2>
        <label className={t.field}>
          Status
          <textarea
            className={stacked ? `${t.statusText} ${st.text}` : t.statusText}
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

      <HomeworkTile
        key={draft.picks.map((p) => p.skill).join()}
        draft={draft}
        readOnly={readOnly || !!sent}
        onPicks={(skills) => setText((now) => withHomework(now, draft.first, skills))}
      />

      <NotesTile draft={draft} readOnly={readOnly || !!sent} onSaved={() => load(true)} />
    </div>
  );
}
