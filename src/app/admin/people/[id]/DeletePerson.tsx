"use client";

// Delete a person and everything about them. It opens a sheet that says what goes and what
// stays, and the button works only once their email is typed.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Sheet, useAsk } from "../../_portal/client";
import ui from "../../_portal/admin.module.css";
import wide from "../../_portal/wide.module.css";
import { isErased } from "@/lib/account/erased";
import { deletePerson } from "../erase-action";

const GOES: Record<string, string> = {
  student: "Their answers, scores, messages, reports and sign-in are deleted for good.",
  parent: "Their messages, settings and sign-in are deleted for good. Their student stays.",
  staff:
    "Their name, private notes, settings, connected accounts and sign-in are deleted for good. So is their application to teach, with its resume and video. If they were a student here first, everything from then goes too.",
};
const FAMILY =
  "Payment records stay for 7 years, with no name on them. Zoom keeps its own recordings: delete those there.";
const STAYS: Record<string, string> = {
  student: FAMILY,
  parent: FAMILY,
  staff:
    "What they wrote to a student or a parent stays with that student, with no name on it. So do their classes, and the records of what they were paid.",
};

export function DeletePerson({
  userId,
  name,
  email,
  role,
  ends,
}: {
  userId: string;
  name: string;
  email: string;
  role: string;
  /** What it ends for an outside tutor's students. */
  ends?: string | null;
}) {
  const [pending, start] = useTransition();
  // why it was refused: it stays, since it says what to do first
  const [why, setWhy] = useState<string | null>(null);
  const router = useRouter();
  const { asking, ask, shut, sure } = useAsk();
  const [typed, setTyped] = useState("");
  // their data went already, and their sign-in did not: there is no name or email left to type
  const again = isErased(email);
  const same = again || typed.trim().toLowerCase() === email.toLowerCase();
  return (
    <>
      <div className={`${ui.actions} ${wide.apart}`}>
        <button
          type="button"
          className={`${ui.btn} ${wide.ends}`}
          data-kind="small"
          onClick={() => {
            setTyped("");
            setWhy(null);
            ask();
          }}
        >
          {again ? "Delete their sign-in" : "Delete this person"}
        </button>
      </div>
      <Sheet open={asking} close={shut} title={again ? "Delete their sign-in?" : `Delete ${name}?`}>
        <form
          className={ui.stack}
          onSubmit={(e) => {
            e.preventDefault();
            if (!same || pending) return;
            sure(() => {
              setWhy(null);
              start(async () => {
                try {
                  const r = await deletePerson({ userId, email: again ? email : typed });
                  if (r.ok) router.replace("/admin/people");
                  else setWhy(r.error);
                } catch {
                  setWhy("That did not go through. Try again.");
                }
              });
            });
          }}
        >
          {again ? (
            <p>Their data is deleted already. This tries to delete their sign-in once more.</p>
          ) : (
            <>
              <p>{GOES[role] ?? GOES.staff}</p>
              {ends && <p>{ends}</p>}
              <p className={ui.note}>{STAYS[role] ?? STAYS.staff}</p>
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
            </>
          )}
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
