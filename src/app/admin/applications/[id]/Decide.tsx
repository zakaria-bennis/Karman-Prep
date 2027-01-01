"use client";

// The founder's side of one application: where it stands, a note to himself, and, apart from both, deleting it.
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { STATUS_WORD, type ApplyStatus } from "@/lib/apply/rules";
import { Confirm, LATE, Toast, useAction } from "../../_portal/client";
import { useDraft } from "../../_portal/draft";
import ui from "../../_portal/admin.module.css";
import { decideApplication, deleteApplication, noteApplication } from "../actions";
import { LongText, tooLong } from "../../_portal/long";

const MOVES = ["call", "accepted", "declined", "new"] as const;
const SAY: Record<(typeof MOVES)[number], string> = {
  call: "Set up a call",
  accepted: "Accept",
  declined: "Decline",
  new: "Back to New",
};

/** As long as the action takes (../actions.ts). */
const NOTE = 4000;

export default function Decide({
  id,
  status,
  note: read,
}: {
  id: string;
  status: ApplyStatus;
  note: string;
}) {
  const { run, pending, said } = useAction();
  // the note as it is stored: what he saved last counts before the page has been read again
  const [saved, setSaved] = useState(read);
  useEffect(() => setSaved(read), [read]);
  const {
    words: note,
    change: setNote,
    was,
    letGo,
    field,
  } = useDraft(`application-note:${id}`, saved);
  // moved along, the button he pressed is gone: the keyboard stays with the choices that are left
  const moves = useRef<HTMLDivElement>(null);
  const before = useRef(status);
  useEffect(() => {
    if (before.current === status) return;
    before.current = status;
    if (document.activeElement === document.body) moves.current?.focus({ preventScroll: true });
  }, [status]);
  return (
    <>
      {status === "started" ? null : (
        <div
          ref={moves}
          className={ui.actions}
          role="group"
          tabIndex={-1}
          aria-label={`Now: ${STATUS_WORD[status]}`}
        >
          {MOVES.filter((m) => m !== status).map((m) => {
            const move = () => run(() => decideApplication({ id, status: m }));
            // these two write to them, so they ask once more
            if (m === "accepted" || m === "declined")
              return (
                <Confirm
                  key={m}
                  disabled={pending}
                  sure={`${SAY[m]} and email them?`}
                  onConfirm={move}
                >
                  {SAY[m]}
                </Confirm>
              );
            return (
              <button
                key={m}
                type="button"
                className={ui.btn}
                data-kind={m === "call" ? "main" : undefined}
                disabled={pending}
                onClick={move}
              >
                {SAY[m]}
              </button>
            );
          })}
        </div>
      )}
      <label className={ui.field}>
        <span>Your note</span>
        <LongText
          ref={field}
          className={ui.textarea}
          rows={4}
          most={NOTE}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <div className={ui.actions}>
        <button
          type="button"
          className={ui.btn}
          disabled={pending || note.trim() === saved || tooLong(note, NOTE)}
          onClick={() =>
            run(
              () => noteApplication({ id, note, was }),
              (r) => {
                if (!r.ok) return;
                letGo();
                setSaved(note.trim());
              }
            )
          }
        >
          Save the note
        </button>
      </div>
      <Toast said={said} />
    </>
  );
}

/** Deletes the whole application. It leaves the page itself: refreshing it, as every other press does, would show it
 *  as not found. What happened is said on the list it goes to. */
export function DeleteApplication({ id }: { id: string }) {
  const router = useRouter();
  const [going, go] = useTransition();
  const [problem, setProblem] = useState("");
  const erase = () =>
    go(async () => {
      const r = await deleteApplication({ id }).catch(() => null);
      if (!r?.ok) return setProblem(r?.error ?? "That did not go through. Try again.");
      window.dispatchEvent(
        new CustomEvent(LATE, { detail: { ok: true, text: "The application was deleted." } })
      );
      router.replace("/admin/applications");
    });
  return (
    <>
      <div className={ui.actions}>
        <Confirm
          kind="danger"
          disabled={going}
          sure="Delete it, the resume and the video?"
          onConfirm={erase}
        >
          Delete the application
        </Confirm>
      </div>
      {problem ? (
        <p className={ui.note} role="alert">
          {problem}
        </p>
      ) : null}
    </>
  );
}
