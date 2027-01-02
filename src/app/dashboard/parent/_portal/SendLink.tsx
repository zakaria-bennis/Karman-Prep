"use client";

// The button that sends a student a link, on Home and on Account. It asks for the student's first name first: the
// parent's own label for the request on their list (founder, 2026-12-31), never shown to whoever opens the link. Only
// so many work at once and a new one cancels the oldest (student-invite-model.ts), so with that many waiting it says so.
import { useState } from "react";
import { useSendStudentLink } from "@/components/parent/useSendStudentLink";
import { FINDER_PARENT } from "@/app/onboarding/_steps/shared";
import { LABEL_MAX, STUDENT_INVITE_LIMITS } from "@/lib/parent/student-invite-model";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { kit } from "@/components/portal-kit/kit";
import { useParent } from "./context";
import styles from "./styles";

const W = FINDER_PARENT.plan;

/** What goes with the link. Many students already have an account, so it is about connecting, not the free test. */
const MESSAGE =
  "I'd like to follow your SAT prep on Karman. Open this to connect with me, or to make your account first:";

export function SendLink({ className }: { className: string }) {
  const { data, refresh } = useParent();
  const { state, send } = useSendStudentLink(MESSAGE);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const waiting = data.invites.filter((i) => i.status === "waiting").length;
  const made = state.kind === "ready";
  const busy = state.kind === "busy";
  if (!open)
    return (
      <>
        <button type="button" className={className} onClick={() => setOpen(true)}>
          {W.send}
        </button>
        {(state.kind === "sent" || state.kind === "copied") && (
          <Say tone="done">{state.kind === "sent" ? W.shared : W.sent}</Say>
        )}
      </>
    );
  return (
    <form
      className={styles.code}
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || busy) return;
        void send(name).then((went) => {
          refresh();
          if (!went) return;
          setOpen(false);
          setName("");
        });
      }}
    >
      <label>
        <span>{W.who}</span>
        <input
          className={styles.input}
          data-words=""
          value={name}
          // who it is for is kept with the link once it is made
          readOnly={made}
          autoFocus
          autoComplete="off"
          maxLength={LABEL_MAX}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <button
        type="submit"
        className={kit.go}
        aria-busy={busy || undefined}
        disabled={busy || !name.trim()}
      >
        {W.send}
      </button>
      {made ? (
        // the link can't be shown again once this page is left (only its hash is kept)
        <>
          <Say>Not sent yet. Copy this link and send it to {name.trim()} now.</Say>
          <input
            className={styles.input}
            data-words=""
            readOnly
            aria-label={W.link}
            value={state.url}
            onFocus={(e) => e.currentTarget.select()}
          />
        </>
      ) : (
        waiting >= STUDENT_INVITE_LIMITS.open && (
          <p className={styles.small}>A new request cancels the oldest one waiting.</p>
        )
      )}
      {state.kind === "error" && <Say tone="problem">{state.text}</Say>}
    </form>
  );
}
