"use client";

// The invite page's one card: a hello and "Start helping", or plain words saying why the link
// doesn't work and what to do.
import Link from "next/link";
import { useState, useTransition } from "react";
import { hanken } from "@/components/site/hanken-font";
import { youngSerif } from "@/components/site/home/fonts";
import type { InviteState } from "@/lib/page-studio/access";
import { actionJoinStudio } from "../../helper-actions";
import styles from "../../_ui/helper/helper.module.css";

const WHY: Record<string, string> = {
  used: "This link has already been used. Ask Zakaria for a new one.",
  expired: "This link has run out. Ask Zakaria for a new one.",
  removed: "This link doesn't work anymore. Ask Zakaria if you still want to help.",
  unknown: "This link doesn't work. Ask Zakaria for a new one.",
};

export default function JoinCard({
  token,
  state,
  admin,
}: {
  token: string;
  state: InviteState;
  admin: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const open = state.state === "open" && !admin;

  return (
    <div className={`${styles.root} ${styles.joinPage} ${hanken.variable} ${youngSerif.variable}`}>
      <main className={`${styles.glass} ${styles.joinCard}`}>
        {open ? (
          <>
            <h1 className={styles.joinTitle}>Hi {state.firstName}</h1>
            <p className={styles.joinText}>
              Zakaria would love your help looking over the Karman website. You can leave notes on
              anything and try out new words. Nothing you do changes the real website.
            </p>
            <button
              type="button"
              className={styles.go}
              aria-busy={pending || undefined}
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await actionJoinStudio(token);
                  if (res && !res.ok) setError(res.error);
                })
              }
            >
              <span>Start helping</span>
            </button>
            {error && (
              <p className={styles.joinError} role="alert">
                {error}
              </p>
            )}
          </>
        ) : (
          <>
            <h1 className={styles.joinTitle}>{admin ? "This link is for your helper" : "Sorry"}</h1>
            <p className={styles.joinText}>
              {admin
                ? "You're signed in as the founder, so opening it here would use it up. Send it to the person you invited."
                : (WHY[state.state] ?? WHY.unknown)}
            </p>
            <Link className={styles.quiet} href="/">
              Go to the Karman website
            </Link>
          </>
        )}
      </main>
    </div>
  );
}
