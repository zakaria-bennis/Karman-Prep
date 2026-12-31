"use client";

// A parent asks their student for something only the student can do: say yes to them, or invite another parent. Only
// the student ever answers or invites (src/lib/parent/invites.ts), so this sends them the page to do it on, by the
// phone's share sheet or copied.
import { useSendLink } from "@/components/parent/useSendStudentLink";
import { settingsHref } from "@/lib/portal/settings-rules";
import { kit } from "@/components/portal-kit/kit";
import { useParent } from "./context";
import styles from "./styles";

export const ASK_CONFIRM = "Can you connect me on Karman? Open this and tap Connect.";
export const ASK_INVITE = "Can you invite another parent on Karman? Open this and tap Invite.";

const page = async () => ({ ok: true as const, path: settingsHref("people") });

export function AskStudent({ label, message }: { label: string; message: string }) {
  const { data } = useParent();
  const { state, send } = useSendLink(page, message);
  if (data.parent.isAdmin) return null;
  if (state.kind === "ready")
    return (
      <input
        className={styles.input}
        readOnly
        aria-label="The link to send"
        value={state.url}
        onFocus={(e) => e.currentTarget.select()}
      />
    );
  const done =
    state.kind === "sent" ? "Sent" : state.kind === "copied" ? "Copied, now paste it" : null;
  return (
    <button type="button" className={kit.quiet} data-now onClick={() => void send()}>
      <span role="status">{done ?? label}</span>
    </button>
  );
}
