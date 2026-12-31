"use client";

// A status that has gone: the words the parents have, when they went and how. Nothing here sends it again.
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
}: {
  first: string;
  went: OwnSent;
  /** What happened just now, when it was sent from this page. */
  said?: string;
}) {
  const [copied, setCopied] = useState<{ tone: "done" | "problem"; text: string } | null>(null);
  const copy = () =>
    navigator.clipboard.writeText(went.text ?? "").then(
      () => setCopied({ tone: "done", text: "Copied." }),
      () => setCopied({ tone: "problem", text: "Copying was blocked. Select the words instead." })
    );
  const tell = copied ?? (said ? { tone: "done" as const, text: said } : null);
  return (
    <section className={`${glass} ${s.panel}`} aria-labelledby="sent">
      <header>
        <h2 id="sent">What {first}&apos;s parents were told</h2>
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
          </div>
        </>
      ) : (
        <p className={s.quiet}>It went out before the words were kept with the session.</p>
      )}
    </section>
  );
}
