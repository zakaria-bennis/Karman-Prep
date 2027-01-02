"use client";

// What he writes down about one applicant: their answers to his two questions on the call, and a note to himself. And
// deleting the whole application.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Confirm, Toast, useAction } from "../../_portal/client";
import ui from "../../_portal/admin.module.css";
import { deleteApplication, interviewNotes, noteApplication } from "../actions";

function Words({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className={ui.field}>
      <span>{label}</span>
      <textarea
        className={ui.textarea}
        rows={4}
        maxLength={4000}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

/** His two questions for the call (founder, 2027-01-01). */
export function Interview({
  id,
  why: w,
  student: st,
}: {
  id: string;
  why: string;
  student: string;
}) {
  const { run, pending, said } = useAction();
  const [why, setWhy] = useState(w);
  const [student, setStudent] = useState(st);
  return (
    <>
      <Words label="Why do you like tutoring?" value={why} onChange={setWhy} />
      <Words label="A student you helped" value={student} onChange={setStudent} />
      <div className={ui.actions}>
        <button
          type="button"
          className={ui.btn}
          disabled={pending || (why.trim() === w && student.trim() === st)}
          onClick={() => run(() => interviewNotes({ id, why, student }))}
        >
          Save what they said
        </button>
      </div>
      <Toast said={said} />
    </>
  );
}

export function Notes({ id, note: saved }: { id: string; note: string }) {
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
      <Words label="Your note" value={note} onChange={setNote} />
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
          sure="Delete it with the videos and files?"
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
