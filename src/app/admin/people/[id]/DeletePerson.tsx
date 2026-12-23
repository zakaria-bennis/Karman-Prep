"use client";

// Delete a student or a parent and everything about them. It opens a sheet that says what goes and what
// stays, and the button works only once their email is typed.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Sheet } from "../../_portal/client";
import ui from "../../_portal/admin.module.css";
import { deletePerson } from "../erase-action";

export function DeletePerson({
  userId,
  name,
  email,
  student,
}: {
  userId: string;
  name: string;
  email: string;
  student: boolean;
}) {
  const [pending, start] = useTransition();
  // why it was refused: it stays, since it says what to do first
  const [why, setWhy] = useState<string | null>(null);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const same = typed.trim().toLowerCase() === email.toLowerCase();
  return (
    <>
      <div className={ui.actions}>
        <button
          type="button"
          className={ui.btn}
          data-kind="small"
          onClick={() => {
            setTyped("");
            setWhy(null);
            setOpen(true);
          }}
        >
          Delete this person
        </button>
      </div>
      <Sheet open={open} close={() => setOpen(false)} title={`Delete ${name}?`}>
        <form
          className={ui.stack}
          onSubmit={(e) => {
            e.preventDefault();
            if (!same || pending) return;
            setWhy(null);
            start(async () => {
              try {
                const r = await deletePerson({ userId, email: typed });
                if (r.ok) router.replace("/admin/people");
                else setWhy(r.error);
              } catch {
                setWhy("That did not go through. Try again.");
              }
            });
          }}
        >
          <p>
            {student
              ? "Their answers, scores, messages, reports and sign-in are deleted for good."
              : "Their messages, settings and sign-in are deleted for good. Their student stays."}
          </p>
          <p className={ui.note}>
            Payment records stay for 7 years, with no name on them. Zoom keeps its own recordings:
            delete those there.
          </p>
          <label className={ui.field}>
            <span>Type {email}</span>
            <input
              className={ui.input}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
            />
          </label>
          <div className={ui.actions}>
            <button
              type="submit"
              className={ui.btn}
              data-kind="danger"
              disabled={!same || pending}
              aria-busy={pending || undefined}
            >
              Delete for good
            </button>
          </div>
          {why && <p role="alert">{why}</p>}
        </form>
      </Sheet>
    </>
  );
}
