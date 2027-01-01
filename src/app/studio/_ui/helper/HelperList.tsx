"use client";

// The founder's list of helpers, under "Invite a helper". Each row shows who claimed the link (the
// account's name and email, which only the founder sees), when, and until when it works. Remove asks
// first, and when the helper has words live on the site it lists them with a clear choice: leave them
// live, or take them off. Words a removed or expired helper left live stay listed here, each with its
// own "Take off the site".
import { useRef, useState } from "react";
import { DOUBLE_MS } from "@/app/admin/_portal/client";
import type { HelperLiveWord, HelperRow } from "@/lib/page-studio/access";
import { actionRemoveHelper } from "../../helper-actions";
import { undoWords } from "../../live-words-actions";
import styles from "./helper.module.css";

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric" });

const PAGE_NAMES: Record<string, string> = {
  "/": "Home",
  "/program": "The SAT Program",
  "/private-tutoring": "Private tutoring",
  "/pricing": "Pricing",
};
const pageName = (path: string) => PAGE_NAMES[path] ?? path;

function status(h: HelperRow): string {
  if (h.removedAt) return "Removed. Their words below are still live.";
  if (Date.parse(h.expiresAt) <= Date.now()) return "Link ran out";
  if (h.claimedAt) return `Opened on ${day(h.claimedAt)}. Helping until ${day(h.expiresAt)}`;
  return `Hasn't opened the link yet. It works until ${day(h.expiresAt)}`;
}

function LiveWords({
  words,
  onTakeOff,
}: {
  words: HelperLiveWord[];
  onTakeOff?: (w: HelperLiveWord) => void;
}) {
  return (
    <ul className={styles.liveWords}>
      {words.map((w) => (
        <li key={w.id}>
          <span>
            {pageName(w.pagePath)}: <s>{w.replacedText}</s> {w.newText}
          </span>
          {onTakeOff && (
            <button type="button" className={styles.quiet} onClick={() => onTakeOff(w)}>
              Take off the site
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function HelperList({
  helpers,
  setHelpers,
  say,
}: {
  helpers: HelperRow[];
  setHelpers: (update: (list: HelperRow[]) => HelperRow[]) => void;
  say: (text: string) => void;
}) {
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // the second half of a double press lands on the question it opened, and is no answer to it
  const since = useRef(0);

  const remove = async (h: HelperRow, takeOff: boolean) => {
    if (Date.now() - since.current < DOUBLE_MS) return;
    setBusy(true);
    const res = await actionRemoveHelper({ id: h.id, takeOff }).catch(() => null);
    setBusy(false);
    setAsking(null);
    if (!res?.ok) return say(res?.error ?? "That didn't work. Check your internet.");
    const keep = !takeOff && h.liveWords.length > 0;
    setHelpers((list) =>
      keep
        ? list.map((x) => (x.id === h.id ? { ...x, removedAt: new Date().toISOString() } : x))
        : list.filter((x) => x.id !== h.id)
    );
    say(
      takeOff && res.takenOff
        ? `${h.firstName} can't open the studio anymore, and their words are off the site.`
        : `${h.firstName} can't open the studio anymore.`
    );
  };

  const takeOff = async (h: HelperRow, w: HelperLiveWord) => {
    const res = await undoWords(w.id).catch(() => null);
    if (!res) return say("That didn't work. Check your internet.");
    if (res.status === "locked") return say(res.reason);
    // done, or no longer live: either way it is off the list
    setHelpers((list) =>
      list
        .map((x) =>
          x.id === h.id ? { ...x, liveWords: x.liveWords.filter((y) => y.id !== w.id) } : x
        )
        .filter((x) => !x.removedAt || x.liveWords.length > 0)
    );
    say("Taken off the site. Visitors see the old words again.");
  };

  return (
    <>
      {helpers.map((h) => {
        const open = asking === h.id;
        const hasLive = h.liveWords.length > 0;
        return (
          <div key={h.id} className={styles.helperCard}>
            <div className={styles.helperRow}>
              <div>
                <strong>{h.firstName}</strong>
                {h.account && (
                  <span>
                    Signed in as {h.account.name}
                    {h.account.email ? `, ${h.account.email}` : ""}
                  </span>
                )}
                <span>{status(h)}</span>
              </div>
              {!h.removedAt && !open && (
                <button
                  type="button"
                  className={styles.quiet}
                  aria-label={`Remove ${h.firstName}`}
                  onClick={() => {
                    since.current = Date.now();
                    setAsking(h.id);
                  }}
                >
                  Remove
                </button>
              )}
            </div>
            {open ? (
              <div className={styles.confirm}>
                {hasLive ? (
                  <>
                    <p className={styles.panelText}>
                      {h.firstName} has these words live on the site:
                    </p>
                    <LiveWords words={h.liveWords} />
                    <div className={styles.row}>
                      <button
                        type="button"
                        className={styles.quiet}
                        disabled={busy}
                        onClick={() => void remove(h, false)}
                      >
                        Leave them live
                      </button>
                      <button
                        type="button"
                        className={styles.go}
                        disabled={busy}
                        onClick={() => void remove(h, true)}
                      >
                        Take them off
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className={styles.panelText}>
                      Remove {h.firstName}? They can&apos;t open the studio after this.
                    </p>
                    <div className={styles.row}>
                      <button
                        type="button"
                        className={styles.go}
                        disabled={busy}
                        onClick={() => void remove(h, false)}
                      >
                        Remove {h.firstName}
                      </button>
                    </div>
                  </>
                )}
                <button
                  type="button"
                  className={styles.quiet}
                  disabled={busy}
                  onClick={() => setAsking(null)}
                >
                  Keep {h.firstName}
                </button>
              </div>
            ) : (
              hasLive && <LiveWords words={h.liveWords} onTakeOff={(w) => void takeOff(h, w)} />
            )}
          </div>
        );
      })}
    </>
  );
}
