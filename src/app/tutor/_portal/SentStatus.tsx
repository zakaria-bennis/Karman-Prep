"use client";

// A status that has gone: its words, when they went and how. One Karman emailed is over. One copied or opened in the
// tutor's own email may never have been sent, so it can be written on and sent after all.
import { useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import type { OwnSent } from "@/lib/tutor-portal/types";
import { clock, dateLong } from "./tutorData";
import st from "./statuses.module.css";
import s from "./student.module.css";

const WENT = { karman: "Sent", mail: "Opened in your email", copy: "Copied" } as const;

export function SentStatus({
  first,
  went,
  said,
  unsent,
  onReopen,
}: {
  first: string;
  went: OwnSent;
  /** What happened just now, when it was sent from this page. */
  said?: string;
  /** What the tutor typed on this page that did not go: another page sent it first. */
  unsent?: string;
  /** It never went. Answers why it couldn't be opened again, or null. */
  onReopen?: () => Promise<string | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [tells, setTells] = useState<{ tone: "done" | "problem"; text: string } | null>(null);
  const copy = () =>
    navigator.clipboard.writeText(went.text ?? "").then(
      () => setTells({ tone: "done", text: "Copied." }),
      () => setTells({ tone: "problem", text: "Copying was blocked. Select the words instead." })
    );
  const tell = tells ?? (said ? { tone: "done" as const, text: said } : null);
  return (
    <section className={`${glass} ${s.panel}`} aria-labelledby="sent">
      <header>
        <h2 id="sent">
          {onReopen ? `Your status to ${first}'s parents` : `What ${first}'s parents were told`}
        </h2>
        <small>
          {WENT[went.how ?? "karman"]} {dateLong(went.at)}, {clock(went.at)}
        </small>
      </header>
      {went.text ? (
        <>
          <textarea className={st.words} value={went.text} aria-label="Status" readOnly />
          <div className={st.sendBar}>
            {tell && <Say tone={tell.tone}>{tell.text}</Say>}
            <button type="button" className={kit.quiet} onClick={() => void copy()}>
              Copy it
            </button>
            {onReopen && (
              <button
                type="button"
                className={kit.quiet}
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  const why = await onReopen();
                  setBusy(false);
                  if (why) setTells({ tone: "problem", text: why });
                }}
              >
                It wasn&apos;t sent
              </button>
            )}
          </div>
        </>
      ) : (
        <p className={s.quiet}>It went out before the words were kept with the session.</p>
      )}
      {unsent && (
        <label className={st.to}>
          Your words here, not sent
          <textarea className={st.words} value={unsent} readOnly />
        </label>
      )}
    </section>
  );
}
