"use client";

// The parent's note after a session, drafted from what was covered (draftNote) for the tutor to
// read, change and send in one press. It goes to the family's notes in the parent portal, into the
// next daily report, and by email when email is on. "Next time" is what the next brief opens with.
import { useEffect, useState } from "react";
import { draftNote } from "@/lib/tutor-portal/rules";
import { ping } from "@/app/dashboard/student/_portal/sound";
import { Sheet } from "./Bits";
import { actionSendNote } from "./actions";
import t from "./tutor.module.css";

export function NoteSheet({
  open,
  bookingId,
  first,
  covered,
  reviewed,
  homework,
  nextAt,
  nextTime,
  onClose,
  onSent,
}: {
  open: boolean;
  bookingId: string;
  first: string;
  covered: string[];
  reviewed: number;
  homework: string[];
  nextAt: string | null;
  nextTime: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const [body, setBody] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<number | null>(null);
  useEffect(() => {
    if (!open) return;
    setBody(
      draftNote({
        first,
        covered,
        reviewed,
        homework,
        nextAt,
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })
    );
    setNext(nextTime);
    setError(null);
    setSent(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const send = async () => {
    if (body.trim().length < 10) {
      setError("Write a sentence or two first.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await actionSendNote({
      bookingId,
      body: body.trim(),
      nextTime: next.trim(),
      covered,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    ping();
    setSent(res.value.emailed);
  };

  return (
    <Sheet
      open={open}
      title={sent !== null ? "Sent" : `Note to ${first}'s parents`}
      onClose={sent !== null ? onSent : onClose}
    >
      {sent !== null ? (
        <div className={t.done}>
          <b>{first}&apos;s parents have it</b>
          <p className={t.mute}>
            {sent > 0 ? "By email and in their portal." : "In their portal and tonight's report."}
          </p>
          <button type="button" className={t.go} onClick={onSent}>
            Done
          </button>
        </div>
      ) : (
        <>
          <label className={t.field}>
            Note
            <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} />
          </label>
          <label className={t.field}>
            Next time
            <input
              value={next}
              onChange={(e) => setNext(e.target.value)}
              maxLength={300}
              placeholder="What you'll cover next"
            />
          </label>
          {error && (
            <p className={t.error} role="alert">
              {error}
            </p>
          )}
          <button type="button" className={t.go} disabled={busy} onClick={send}>
            {busy ? "Sending" : "Send to parents"}
          </button>
        </>
      )}
    </Sheet>
  );
}
