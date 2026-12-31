"use client";

// A parent asks their student for something only the student can do: say yes to them, or invite another parent. Only
// the student ever answers or invites (src/lib/parent/invites.ts), so this sends them the page to do it on, by the
// phone's share sheet or copied. Reminding one who hasn't answered is a round button with two arrows (founder,
// 2026-12-31).
import { useSendLink } from "@/components/parent/useSendStudentLink";
import { settingsHref } from "@/lib/portal/settings-rules";
import { kit } from "@/components/portal-kit/kit";
import { useParent } from "./context";
import styles from "./styles";

const ASK_CONFIRM = "Can you connect me on Karman? Open this and tap Connect.";
const ASK_INVITE = "Can you invite another parent on Karman? Open this and tap Invite.";

const page = async () => ({ ok: true as const, path: settingsHref("people") });

export function AskStudent({ name, remind = false }: { name: string; remind?: boolean }) {
  const { data } = useParent();
  const { state, send } = useSendLink(page, remind ? ASK_CONFIRM : ASK_INVITE);
  if (data.parent.isAdmin) return null;
  if (state.kind === "ready")
    return (
      <input
        className={styles.input}
        data-words=""
        readOnly
        aria-label="The link to send"
        value={state.url}
        onFocus={(e) => e.currentTarget.select()}
      />
    );
  const done =
    state.kind === "sent" ? "Sent" : state.kind === "copied" ? "Copied, now paste it" : null;
  if (!remind)
    return (
      <button type="button" className={kit.quiet} data-now onClick={() => void send()}>
        <span role="status">{done ?? `Ask ${name}`}</span>
      </button>
    );
  return (
    <>
      <span role="status" className={styles.remindSaid}>
        {done}
      </span>
      <button
        type="button"
        className={`${kit.quiet} ${styles.round}`}
        data-now
        aria-label={`Remind ${name}`}
        data-tip={`Remind ${name}`}
        onClick={() => void send()}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M20 11a8 8 0 0 0-14.3-4.4L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.3 4.4L20 15.5M20 20v-4.5h-4.5" />
        </svg>
      </button>
    </>
  );
}
