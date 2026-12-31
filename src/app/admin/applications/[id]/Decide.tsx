"use client";

// The founder's side of one application: where it stands, a note to himself, and deleting it.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { STATUS_WORD, type ApplyStatus } from "@/lib/apply/rules";
import { Confirm, Toast, useAction } from "../../_portal/client";
import ui from "../../_portal/admin.module.css";
import { decideApplication, deleteApplication, noteApplication } from "../actions";

const MOVES = ["call", "accepted", "declined", "new"] as const;
const SAY: Record<(typeof MOVES)[number], string> = {
  call: "Set up a call",
  accepted: "Accept",
  declined: "Decline",
  new: "Back to New",
};

export default function Decide({
  id,
  status,
  note: saved,
}: {
  id: string;
  status: ApplyStatus;
  note: string;
}) {
  const { run, pending, said } = useAction();
  const [note, setNote] = useState(saved);
  const router = useRouter();
  const [going, go] = useTransition();
  const [problem, setProblem] = useState("");
  // leaves the page itself: refreshing it, as every other press does, would show it as not found
  const erase = () =>
    go(async () => {
      const r = await deleteApplication({ id }).catch(() => null);
      if (r?.ok) router.replace("/admin/applications");
      else setProblem(r?.error ?? "That did not go through. Try again.");
    });
  return (
    <>
      {status === "started" ? null : (
        <div className={ui.actions} role="group" aria-label={`Now: ${STATUS_WORD[status]}`}>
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
        <textarea
          className={ui.textarea}
          rows={4}
          maxLength={4000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <div className={ui.actions}>
        <button
          type="button"
          className={ui.btn}
          disabled={pending || note.trim() === saved}
          onClick={() => run(() => noteApplication({ id, note }))}
        >
          Save the note
        </button>
        <Confirm
          disabled={pending || going}
          sure="Delete it, the resume and the video?"
          onConfirm={erase}
        >
          Delete
        </Confirm>
      </div>
      {problem ? (
        <p className={ui.note} role="alert">
          {problem}
        </p>
      ) : null}
      <Toast said={said} />
    </>
  );
}
