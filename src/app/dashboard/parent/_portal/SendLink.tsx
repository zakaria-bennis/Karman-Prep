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

export function SendLink({ label = W.send, className }: { label?: string; className: string }) {
  const { data, refresh } = useParent();
  const { state, send } = useSendStudentLink(W.message);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const waiting = data.invites.filter((i) => i.status === "waiting").length;
  const made = state.kind === "ready";
  const busy = state.kind === "busy";
  if (!open)
    return (
      <>
        <button type="button" className={className} data-now onClick={() => setOpen(true)}>
          {label}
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
        Send
      </button>
      {made ? (
        <input
          className={styles.input}
          data-words=""
          readOnly
          aria-label={W.link}
          value={state.url}
          onFocus={(e) => e.currentTarget.select()}
        />
      ) : (
        waiting >= STUDENT_INVITE_LIMITS.open && (
          <p className={styles.small}>A new request cancels the oldest one waiting.</p>
        )
      )}
      {state.kind === "error" && <Say tone="problem">{state.text}</Say>}
    </form>
  );
}
