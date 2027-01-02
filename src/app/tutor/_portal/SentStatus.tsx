"use client";

// A status that has gone: its words, when they went and how. One Karman emailed can go again, to an address put right
// (SendAgain.tsx). One copied or opened in the tutor's own email may never have been sent, so it can be written on and
// sent after all.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { glass } from "@/components/portal-kit/kit";
import kit from "@/components/portal-kit/kit.module.css";
import type { OwnSent } from "@/lib/tutor-portal/types";
import { land, say } from "./keptFocus";
import { clock, dateLong } from "./tutorData";
import st from "./statuses.module.css";
import s from "./student.module.css";

const WENT = { karman: "Sent", mail: "Opened in your email", copy: "Copied" } as const;

export function SentStatus({
  first,
  went,
  word,
  said,
  unsent,
  again,
  onReopen,
}: {
  first: string;
  went: OwnSent;
  /** How it went, when `went` can't say. */
  word?: string;
  /** What happened just now, when it was sent from this page. */
  said?: string;
  /** What the tutor typed on this page that did not go: another page sent it first. */
  unsent?: string;
  /** The parents' address, and Send again. */
  again?: ReactNode;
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
  // sent from this page just now: a long status leaves the page in the middle of the words, so its top is shown
  const top = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!said) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    top.current?.scrollIntoView?.({ block: "center", behavior: still ? "auto" : "smooth" });
    // the button that sent it is gone
    land(top.current?.querySelector("h2"));
    say(said);
  }, [said]);
  return (
    <section className={`${glass} ${s.panel}`} aria-labelledby="sent">
      <header ref={top}>
        <h2 id="sent">
          {onReopen || (word && word !== WENT.karman)
            ? `Your status to ${first}'s parents`
            : `What ${first}'s parents were told`}
        </h2>
        <small>
          {word ?? WENT[went.how ?? "karman"]} {dateLong(went.at)}, {clock(went.at)}
        </small>
      </header>
      {said && <Say tone="done">{said}</Say>}
      {went.text ? (
        <>
          <textarea className={st.words} value={went.text} aria-label="Status" readOnly />
          <div className={st.sendBar}>
            {tells && <Say tone={tells.tone}>{tells.text}</Say>}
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
        <p className={s.quiet}>The words that went out weren&apos;t kept.</p>
      )}
      {went.text && again}
      {unsent && (
        <label className={st.to}>
          Your words here, not sent
          <textarea className={st.words} value={unsent} readOnly />
        </label>
      )}
    </section>
  );
}
