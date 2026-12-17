"use client";

// The founder's "Invite a helper": type a first name, get one private link to send. The list shows
// who has a link, whether they have opened it, and until when it works; Remove ends it at once.
import { useEffect, useState } from "react";
import type { HelperRow } from "@/lib/page-studio/access";
import { actionInviteHelper, actionListHelpers, actionRemoveHelper } from "../../helper-actions";
import styles from "./helper.module.css";

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric" });

export default function InviteHelpers({ say }: { say: (text: string) => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<{ name: string; url: string } | null>(null);
  const [helpers, setHelpers] = useState<HelperRow[] | null>(null);

  useEffect(() => {
    void actionListHelpers().then((res) => setHelpers(res.ok ? res.helpers : []));
  }, []);

  const invite = async () => {
    setBusy(true);
    setError(null);
    const res = await actionInviteHelper({ firstName: name }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError(res?.error ?? "That didn't work. Check your internet.");
    setMade({ name: res.helper.firstName, url: `${window.location.origin}${res.path}` });
    setHelpers((list) => [res.helper, ...(list ?? [])]);
    setName("");
  };

  return (
    <div className={styles.group}>
      <h3 className={styles.groupTitle}>Invite a helper</h3>
      {made ? (
        <>
          <p className={styles.panelText}>
            Send this link to {made.name}. It works once, for 14 days. They sign in to Karman, then
            they can leave notes and try new words. Nothing they do changes the real website.
          </p>
          <p className={styles.inviteLink}>{made.url}</p>
          <div className={styles.row}>
            <button
              type="button"
              className={styles.go}
              onClick={async () => {
                const ok = await navigator.clipboard?.writeText(made.url).then(
                  () => true,
                  () => false
                );
                say(ok ? "Link copied." : "Select the link and copy it.");
              }}
            >
              Copy link
            </button>
            <button type="button" className={styles.quiet} onClick={() => setMade(null)}>
              Invite someone else
            </button>
          </div>
        </>
      ) : (
        <form
          className={styles.row}
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) void invite();
          }}
        >
          <input
            className={styles.input}
            value={name}
            maxLength={40}
            autoComplete="off"
            placeholder="Their first name"
            aria-label="Their first name"
            onChange={(e) => setName(e.target.value)}
          />
          <button
            type="submit"
            className={styles.go}
            disabled={!name.trim() || busy}
            aria-busy={busy || undefined}
          >
            Make a link
          </button>
        </form>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {helpers?.map((h) => {
        const over = Date.parse(h.expiresAt) <= Date.now();
        const when = over
          ? "Link ran out"
          : h.claimedAt
            ? `Helping until ${day(h.expiresAt)}`
            : `Hasn't opened the link yet. It works until ${day(h.expiresAt)}`;
        return (
          <div key={h.id} className={styles.helperRow}>
            <div>
              <strong>{h.firstName}</strong>
              <span>{when}</span>
            </div>
            <button
              type="button"
              className={styles.quiet}
              aria-label={`Remove ${h.firstName}`}
              onClick={async () => {
                const res = await actionRemoveHelper({ id: h.id }).catch(() => null);
                if (!res?.ok) return say(res?.error ?? "That didn't work. Check your internet.");
                setHelpers((list) => (list ?? []).filter((x) => x.id !== h.id));
                say(`${h.firstName} can't open the studio anymore.`);
              }}
            >
              Remove
            </button>
          </div>
        );
      })}
    </div>
  );
}
