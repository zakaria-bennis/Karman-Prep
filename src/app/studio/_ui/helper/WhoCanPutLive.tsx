"use client";

// The founder's "Who can put words live": Only me (the default) or Helpers too. Helpers see the
// change the next time they open the studio; the actions check it on every press.
import { useState } from "react";
import { setWhoCanPutWordsLive } from "../../live-words-actions";
import styles from "./helper.module.css";

type Who = "admin" | "helpers";

export default function WhoCanPutLive({
  initial,
  say,
}: {
  initial: Who;
  say: (text: string) => void;
}) {
  const [who, setWho] = useState<Who>(initial);
  const [busy, setBusy] = useState(false);
  const choose = async (next: Who) => {
    if (next === who || busy) return;
    setBusy(true);
    const res = await setWhoCanPutWordsLive(next).catch(() => null);
    setBusy(false);
    if (!res?.ok) return say(res?.error ?? "That didn't save. Check your internet.");
    setWho(res.value);
    say(
      res.value === "helpers"
        ? "Helpers can put words live now."
        : "Only you can put words live now."
    );
  };
  return (
    <div className={styles.group}>
      <h3 className={styles.groupTitle}>Who can put words live</h3>
      <div className={styles.chips} aria-busy={busy || undefined}>
        <button
          type="button"
          className={styles.chip}
          aria-pressed={who === "admin"}
          onClick={() => void choose("admin")}
        >
          Only me
        </button>
        <button
          type="button"
          className={styles.chip}
          aria-pressed={who === "helpers"}
          onClick={() => void choose("helpers")}
        >
          Helpers too
        </button>
      </div>
    </div>
  );
}
