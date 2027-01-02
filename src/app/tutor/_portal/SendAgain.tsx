"use client";

// Under a status that has gone: the parents' address, to put right, and Send again, with the same words
// (status-again-actions.ts). At any time: the parents may write a week later that nothing came.
import { useRef, useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import { actionSendStatusAgain } from "./status-again-actions";
import { EMAIL } from "./parentsEmail";
import { emailFor, rememberEmail } from "./statusMemory";
import st from "./statuses.module.css";
import s from "./student.module.css";

export function SendAgain({
  clerkId,
  sessionId,
  text,
  sentTo,
  saved,
  zone,
  first,
  onSent,
}: {
  clerkId: string;
  sessionId?: string;
  text: string;
  /** Where it went, when that is known. */
  sentTo: string | null;
  /** The address kept for the parents. */
  saved: string;
  /** The clock the day in its subject goes by. */
  zone: string;
  /** Whether it ever went is not known: it was sent, or only copied. */
  first?: boolean;
  onSent: (email: string, at: string) => void;
}) {
  // typed and not sent yet, it is there again after leaving, as on one still to send
  const shown = sentTo ?? saved;
  const key = `sent ${sessionId ?? `${clerkId} ${text}`}`;
  const [typed, setTyped] = useState<string | null>(() => {
    const was = emailFor(key, shown);
    return was === shown ? null : was;
  });
  const press = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const email = (typed ?? sentTo ?? saved).trim();
  const good = EMAIL.test(email);
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (!good || busy) return;
        setBusy(true);
        setError(null);
        const r = await actionSendStatusAgain({
          ...{ studentClerkId: clerkId, sessionId, text, email },
          zone,
          press: (press.current ??= crypto.randomUUID()),
        }).catch(() => null);
        setBusy(false);
        if (!r?.ok) return setError(r?.error ?? "It wasn't sent. Check the connection.");
        press.current = null;
        setTyped(null);
        rememberEmail(key, shown, shown);
        onSent(email.toLowerCase(), r.value.at);
      }}
    >
      <label className={st.to}>
        {sentTo && typed === null ? "Sent to" : "Parents' email"}
        <input
          type="email"
          value={typed ?? sentTo ?? saved}
          autoComplete="off"
          placeholder="name@gmail.com"
          onChange={(e) => {
            setTyped(e.target.value);
            rememberEmail(key, e.target.value, shown);
            setError(null);
          }}
        />
      </label>
      <div className={st.sendBar}>
        {error && <Say tone="problem">{error}</Say>}
        <p className={`${s.quiet} ${st.line}`} role="status">
          {good
            ? first
              ? "This sends the parents these same words."
              : "Wrong address? Correct it and send the same words again."
            : `${email ? "Check" : "Add"} the parents' email to send this${first ? "" : " again"}.`}
        </p>
        <button type="submit" className={kit.quiet} disabled={!good || busy}>
          {first ? "Send" : "Send again"}
        </button>
      </div>
    </form>
  );
}
